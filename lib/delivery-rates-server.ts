import "server-only";
import type { createClient } from "@/lib/supabase/server";

export function readDeliveryRates(
  supabase: Awaited<ReturnType<typeof createClient>>,
) {
  return supabase
    .from("delivery_rates")
    .select("inside,outside,version")
    .eq("id", true)
    .single();
}
