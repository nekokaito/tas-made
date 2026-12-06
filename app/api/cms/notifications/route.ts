import { z } from "zod";
import { requireAdmin, sameOrigin } from "@/lib/cms/auth";
import { CmsError, checkDatabase } from "@/lib/cms/errors";
import { endpoint, readJson } from "@/lib/cms/http";
import { notificationQueues } from "@/lib/cms/notifications";
import { uuid } from "@/lib/cms/schemas";

export const dynamic = "force-dynamic";

const markInput = z.discriminatedUnion("by", [
  z.object({ by: z.literal("id"), adminId: uuid, id: uuid }).strict(),
  z
    .object({
      by: z.literal("all"),
      adminId: uuid,
      through: z.string().datetime({ offset: true }),
    })
    .strict(),
  z
    .object({
      by: z.literal("record"),
      adminId: uuid,
      id: uuid,
      queue: z.enum(["orders", "payments", "custom-orders"]),
    })
    .strict(),
]);

export function GET(request: Request) {
  return endpoint(async () => {
    const { supabase, admin } = await requireAdmin();
    const params = new URL(request.url).searchParams;
    const view = params.get("view");
    if (view === "summary") {
      const result = await supabase.rpc("cms_notification_summary");
      checkDatabase(result.error);
      return result.data;
    }

    const page = z.coerce
      .number()
      .int()
      .min(1)
      .max(1000000)
      .parse(params.get("page") ?? 1);
    const pageSize = 20;
    const offset = (page - 1) * pageSize;
    let query = supabase
      .from("cms_notifications")
      .select("*", { count: "exact" })
      .eq("admin_id", admin.id);
    if (view === "unread") query = query.eq("is_read", false);
    const result = await query
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + pageSize - 1);
    checkDatabase(result.error);
    return { rows: result.data ?? [], total: result.count ?? 0, pageSize };
  });
}

export function PATCH(request: Request) {
  return endpoint(async () => {
    if (!sameOrigin(request))
      throw new CmsError(403, "Invalid request origin.");
    const { supabase, admin } = await requireAdmin();
    const input = markInput.parse(await readJson(request));
    if (input.adminId !== admin.id)
      throw new CmsError(403, "Your account changed. Please reload.");
    let query = supabase
      .from("cms_notifications")
      .update({ is_read: true })
      .eq("admin_id", admin.id)
      .eq("is_read", false);
    switch (input.by) {
      case "id":
        query = query.eq("id", input.id);
        break;
      case "all":
        query = query.lte("created_at", input.through);
        break;
      case "record":
        query = query
          .eq("kind", notificationQueues[input.queue])
          .eq("record_id", input.id);
        break;
    }
    const { error } = await query;
    checkDatabase(error);
    return { ok: true };
  });
}
