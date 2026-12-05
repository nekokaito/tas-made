import "server-only";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/cms/auth";
import { checkDatabase, CmsError } from "@/lib/cms/errors";
import type { Database } from "@/types/database";

export type CmsComplaint = Pick<
  Database["public"]["Tables"]["customer_complaints"]["Row"],
  "id" | "message" | "created_at"
> & {
  customer: Pick<
    Database["public"]["Tables"]["users"]["Row"],
    "name" | "image_url"
  > | null;
};

export async function readCmsComplaints(page: number, recordId?: string) {
  const { supabase } = await requireAdmin().catch((error: unknown) => {
    if (error instanceof CmsError && [401, 403].includes(error.status)) {
      redirect("/cms/login");
    }
    throw error;
  });
  const pageSize = 20;
  const offset = (page - 1) * pageSize;
  const query = supabase
    .from("customer_complaints")
    .select(
      "id,message,created_at,customer:users!customer_complaints_user_id_fkey(name,image_url)",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });
  const result = await (recordId
    ? query.eq("id", recordId)
    : query.range(offset, offset + pageSize - 1));
  if (result.error?.code === "PGRST103") {
    return { rows: [], hasNextPage: false };
  }
  checkDatabase(result.error);
  return {
    rows: result.data ?? [],
    hasNextPage: (result.count ?? 0) > offset + pageSize,
  };
}
