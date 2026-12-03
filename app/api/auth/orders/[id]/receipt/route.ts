import { z } from "zod";
import { requireCustomer } from "@/lib/auth/customer";
import { AuthError, authEndpoint } from "@/lib/auth/http";

interface ReceiptRouteProps {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, { params }: ReceiptRouteProps) {
  return authEndpoint(async () => {
    const { supabase } = await requireCustomer();
    const id = z
      .string()
      .uuid()
      .parse((await params).id);
    const { data, error, status } = await supabase.rpc(
      "customer_order_receipt",
      {
        p_id: id,
      },
    );
    if (error?.code === "P0002") throw new AuthError(404, "Order not found.");
    if (error?.code === "42501")
      throw new AuthError(403, "This customer account is unavailable.");
    if (error?.code === "PGRST202") {
      console.error("Customer receipt database function is missing.");
      throw new AuthError(
        503,
        "Receipt downloads are temporarily unavailable.",
      );
    }
    if (error || !data) {
      console.error("Customer receipt could not be loaded", {
        status,
        code: error?.code ?? null,
      });
      throw new AuthError(
        503,
        "The receipt could not be loaded. Please try again.",
      );
    }
    return data;
  });
}
