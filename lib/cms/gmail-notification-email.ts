import "server-only";
import { z } from "zod";

export interface GmailCredentials {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}

export interface NotificationEmailMessage {
  id: string;
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface EmailOutcome {
  status: "sent" | "retry" | "uncertain" | "failed";
  delay: number;
  error: string | null;
}

const checkGmailAuthorization: EmailOutcome = {
  status: "retry",
  delay: 3600,
  error: "Check the Gmail authorization for the CMS sender.",
};
const retryGmail: EmailOutcome = {
  status: "retry",
  delay: 300,
  error: "Gmail is temporarily unavailable. Retrying.",
};
const unconfirmedDelivery: EmailOutcome = {
  status: "failed",
  delay: 0,
  error: "Gmail could not confirm delivery. Check the sender’s Sent folder.",
};

function mimeBodyPart(
  contentType: "text/plain" | "text/html",
  content: string,
) {
  return [
    `Content-Type: ${contentType}; charset=UTF-8`,
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(content)
      .toString("base64")
      .match(/.{1,76}/g)
      ?.join("\r\n") ?? "",
  ];
}

function gmailMessage({
  id,
  from,
  to,
  subject,
  text,
  html,
}: NotificationEmailMessage) {
  // Ten Unicode code points fit in one RFC 2047 encoded word, even at four bytes each.
  const encodedSubject = (subject.match(/[\s\S]{1,10}/gu) ?? [])
    .map((part) => `=?UTF-8?B?${Buffer.from(part).toString("base64")}?=`)
    .join("\r\n ");
  const boundary = `cms-notification-${id}`;
  const lines = [
    `From: Tas Made <${from}>`,
    `To: ${to}`,
    `Subject: ${encodedSubject}`,
    `Message-ID: <cms-notification-${id}@${from.split("@")[1]}>`,
    `Date: ${new Date().toUTCString().replace("GMT", "+0000")}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    ...mimeBodyPart("text/plain", text),
    `--${boundary}`,
    ...mimeBodyPart("text/html", html),
    `--${boundary}--`,
    "",
  ];
  return Buffer.from(lines.join("\r\n")).toString("base64url");
}

export async function sendGmailNotification(
  message: NotificationEmailMessage,
  credentials: GmailCredentials,
): Promise<EmailOutcome> {
  let tokenResponse: Response;
  try {
    tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "refresh_token",
        client_id: credentials.clientId,
        client_secret: credentials.clientSecret,
        refresh_token: credentials.refreshToken,
      }),
      signal: AbortSignal.timeout(8000),
      redirect: "error",
    });
  } catch {
    return retryGmail;
  }
  if (tokenResponse.status === 429 || tokenResponse.status >= 500)
    return retryGmail;
  if (!tokenResponse.ok) return checkGmailAuthorization;
  const token = z
    .object({ access_token: z.string().min(1) })
    .safeParse(await tokenResponse.json().catch(() => null));
  if (!token.success) return retryGmail;

  let response: Response;
  try {
    response = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/${encodeURIComponent(message.from)}/messages/send`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token.data.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ raw: gmailMessage(message) }),
        signal: AbortSignal.timeout(8000),
        redirect: "error",
      },
    );
  } catch {
    return unconfirmedDelivery;
  }

  if (response.ok) {
    const sent = z
      .object({ id: z.string().min(1) })
      .safeParse(await response.json().catch(() => null));
    return sent.success
      ? { status: "sent", delay: 0, error: null }
      : unconfirmedDelivery;
  }
  if (response.status === 408 || response.status >= 500)
    return unconfirmedDelivery;
  const result = z
    .object({
      error: z.object({
        errors: z.array(z.object({ reason: z.string() })).optional(),
      }),
    })
    .safeParse(await response.json().catch(() => null));
  const reasons = result.success ? (result.data.error.errors ?? []) : [];
  const rateLimited = reasons.some(({ reason }) =>
    [
      "rateLimitExceeded",
      "userRateLimitExceeded",
      "dailyLimitExceeded",
      "quotaExceeded",
    ].includes(reason),
  );
  if (response.status === 429 || rateLimited) {
    const retryAfter = response.headers.get("retry-after");
    const seconds = Number(retryAfter);
    const delay = Number.isFinite(seconds)
      ? seconds
      : (Date.parse(retryAfter ?? "") - Date.now()) / 1000;
    return {
      status: "retry",
      delay: Math.min(
        86400,
        Math.max(3600, Number.isFinite(delay) ? Math.ceil(delay) : 0),
      ),
      error: "Gmail’s sending limit was reached. Delivery is queued.",
    };
  }
  if (response.status === 401 || response.status === 403)
    return checkGmailAuthorization;
  return {
    status: "failed",
    delay: 0,
    error: "Gmail rejected this notification.",
  };
}
