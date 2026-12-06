import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { checkDatabase, CmsError } from "@/lib/cms/errors";
import { endpoint } from "@/lib/cms/http";
import {
  notificationEmailConfig,
  notificationEmailJob,
  sendCmsNotificationEmail,
} from "@/lib/cms/notification-email-server";
import { getSupabaseConfig } from "@/lib/supabase/config";
import type { Database } from "@/types/database";

export const maxDuration = 30;

export function POST(request: Request) {
  return endpoint(async () => {
    const secret = Buffer.from(
      process.env.CMS_NOTIFICATION_EMAIL_WORKER_SECRET ?? "",
    );
    const authorization = Buffer.from(
      request.headers.get("authorization") ?? "",
    );
    const expected = Buffer.concat([Buffer.from("Bearer "), secret]);
    if (
      secret.length < 32 ||
      authorization.length !== expected.length ||
      !timingSafeEqual(authorization, expected)
    ) {
      throw new CmsError(401, "Worker authorization required.");
    }
    const config = notificationEmailConfig();
    if (!config) throw new CmsError(503, "Email delivery is not configured.");

    const { url } = getSupabaseConfig();
    const database = createClient<Database>(url, config.supabaseSecret, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const claim = await database.rpc(
      config.provider === "gmail"
        ? "cms_claim_gmail_notification_email"
        : "cms_claim_notification_email",
    );
    checkDatabase(claim.error);
    if (claim.data === null) return { processed: false };
    const job = notificationEmailJob.parse(claim.data);
    const outcome = await sendCmsNotificationEmail(job, config);
    const result = await database.rpc("cms_finish_notification_email", {
      p_id: job.id,
      p_lease_id: job.leaseId,
      p_outcome: outcome.status,
      p_delay: outcome.delay,
      p_error: outcome.error,
    });
    checkDatabase(result.error);
    return { processed: result.data, outcome: outcome.status };
  });
}
