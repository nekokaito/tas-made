import "server-only";
import { z } from "zod";
import {
  sendGmailNotification,
  type EmailOutcome,
} from "@/lib/cms/gmail-notification-email";
import { cmsNotificationSection } from "@/lib/cms/notifications";

const emailAddress = z
  .string()
  .trim()
  .max(254)
  .email("Enter a valid email address.");
export const notificationEmailInput = z
  .object({ adminId: z.string().uuid(), email: emailAddress.nullable() })
  .strict();

export const notificationEmailStatus = z.object({
  email: z.string().nullable(),
  lastSentAt: z.string().nullable(),
  pending: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
  lastError: z.string().nullable(),
});

const notificationConfig = z
  .object({
    workerSecret: z.string().min(32),
    supabaseSecret: z.string().min(1),
    from: emailAddress,
    origin: z
      .string()
      .url()
      .refine((url) => /^https?:\/\//.test(url)),
  })
  .and(
    z.discriminatedUnion("provider", [
      z.object({ provider: z.literal("resend"), resendKey: z.string().min(1) }),
      z.object({
        provider: z.literal("gmail"),
        clientId: z.string().trim().min(1),
        clientSecret: z.string().trim().min(1),
        refreshToken: z.string().trim().min(1),
      }),
    ]),
  );

export function notificationEmailConfig() {
  const config = notificationConfig.safeParse({
    workerSecret: process.env.CMS_NOTIFICATION_EMAIL_WORKER_SECRET,
    supabaseSecret: process.env.SUPABASE_SECRET_KEY,
    provider: process.env.CMS_NOTIFICATION_EMAIL_PROVIDER ?? "resend",
    resendKey: process.env.RESEND_API_KEY,
    from: process.env.CMS_NOTIFICATION_FROM_EMAIL,
    origin: process.env.CMS_NOTIFICATION_EMAIL_SITE_URL,
    clientId: process.env.CMS_NOTIFICATION_GMAIL_CLIENT_ID,
    clientSecret: process.env.CMS_NOTIFICATION_GMAIL_CLIENT_SECRET,
    refreshToken: process.env.CMS_NOTIFICATION_GMAIL_REFRESH_TOKEN,
  });
  return config.success ? config.data : null;
}

export const notificationEmailJob = z.object({
  id: z.string().uuid(),
  leaseId: z.string().uuid(),
  email: emailAddress,
  kind: z.string(),
  recordId: z.string().uuid(),
  title: z.string(),
  message: z.string(),
});

type EmailJob = z.infer<typeof notificationEmailJob>;
type Sender = z.infer<typeof notificationConfig>;

const uncertain: EmailOutcome = {
  status: "uncertain",
  delay: 300,
  error: "The email provider did not confirm the request. Retrying.",
};

export async function sendCmsNotificationEmail(
  job: EmailJob,
  sender: Sender,
): Promise<EmailOutcome> {
  const section = cmsNotificationSection(job.kind);
  const link = new URL(
    section ? `/cms/${section}` : "/cms/notifications",
    sender.origin,
  );
  if (section) link.searchParams.set("record", job.recordId);
  const subject = `Tas Made CMS · ${job.title.replace(/[\r\n]+/g, " ").slice(0, 160)}`;
  const message = {
    id: job.id,
    from: sender.from,
    to: job.email,
    subject,
    text: `${job.message}\n\nOpen in the CMS: ${link.href}`,
  };
  if (sender.provider === "gmail")
    return sendGmailNotification(message, sender);

  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${sender.resendKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `cms-notification/${job.id}`,
      },
      body: JSON.stringify({
        from: message.from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
      }),
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return uncertain;
  }

  const body: unknown = await response.json().catch(() => null);
  const result = z
    .object({ id: z.string().min(1).optional(), name: z.string().optional() })
    .safeParse(body);
  const details = result.success ? result.data : undefined;
  if (response.ok) {
    return details?.id ? { status: "sent", delay: 0, error: null } : uncertain;
  }

  if (response.status === 429) {
    const quota =
      details?.name === "daily_quota_exceeded" ||
      details?.name === "monthly_quota_exceeded";
    const retryAfter = Number(response.headers.get("retry-after"));
    return {
      status: "retry",
      delay: Math.max(
        quota ? 3600 : 60,
        Number.isFinite(retryAfter) ? Math.ceil(retryAfter) : 0,
      ),
      error: quota
        ? "Email provider quota reached. Delivery is queued."
        : "Email provider rate limit reached. Retrying.",
    };
  }
  if (response.status === 401 || response.status === 403) {
    return {
      status: "retry",
      delay: 3600,
      error: "Check the email provider key and verified sender.",
    };
  }
  if (
    response.status >= 500 ||
    response.status === 408 ||
    details?.name === "concurrent_idempotent_requests"
  ) {
    return uncertain;
  }
  return {
    status: "failed",
    delay: 0,
    error: "The email provider rejected this notification.",
  };
}
