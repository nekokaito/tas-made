import { requireAdmin, sameOrigin } from "@/lib/cms/auth";
import { checkDatabase, CmsError } from "@/lib/cms/errors";
import { endpoint, readJson } from "@/lib/cms/http";
import {
  notificationEmailConfig,
  notificationEmailInput,
  notificationEmailStatus,
} from "@/lib/cms/notification-email-server";

export function GET() {
  return endpoint(async () => {
    const { supabase } = await requireAdmin();
    const { data, error } = await supabase.rpc(
      "cms_notification_email_settings",
    );
    checkDatabase(error);
    return {
      ...notificationEmailStatus.parse(data),
      configured: !!notificationEmailConfig(),
    };
  });
}

export function PATCH(request: Request) {
  return endpoint(async () => {
    if (!sameOrigin(request))
      throw new CmsError(403, "Invalid request origin.");
    const { supabase, admin } = await requireAdmin();
    const { adminId, email } = notificationEmailInput.parse(
      await readJson(request),
    );
    if (admin.id !== adminId)
      throw new CmsError(403, "Your account changed. Please reload.");
    const { data, error } = await supabase.rpc("cms_save_notification_email", {
      p_email: email,
    });
    checkDatabase(error);
    return {
      ...notificationEmailStatus.parse(data),
      configured: !!notificationEmailConfig(),
    };
  });
}
