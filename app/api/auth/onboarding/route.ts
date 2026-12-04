import { z } from "zod";
import { requireCustomer } from "@/lib/auth/customer";
import { AuthError, authEndpoint, readJson, sameOrigin } from "@/lib/auth/http";
import {
  onboardingResults,
  type CustomerOnboardingStatus,
} from "@/lib/onboarding";

const result = z.enum(onboardingResults);
const submission = z
  .object({ customerId: z.string().uuid(), status: result })
  .strict();

export async function GET() {
  return authEndpoint(async (): Promise<CustomerOnboardingStatus> => {
    const { supabase, customer } = await requireCustomer();
    const { data, error } = await supabase
      .from("customer_onboarding")
      .select("status")
      .eq("customer_id", customer.id)
      .maybeSingle();
    const saved = result.safeParse(data?.status);
    if (error || (data && !saved.success))
      throw new AuthError(
        503,
        "The Getting Started guide is temporarily unavailable.",
      );
    return {
      customerId: customer.id,
      status: saved.success ? saved.data : "unseen",
    };
  });
}

export async function PUT(request: Request) {
  return authEndpoint(async (): Promise<CustomerOnboardingStatus> => {
    if (!sameOrigin(request))
      throw new AuthError(403, "Invalid request origin.");
    const input = submission.parse(await readJson(request));
    const { supabase, customer } = await requireCustomer();
    if (input.customerId !== customer.id)
      throw new AuthError(
        409,
        "Your account changed. Please reopen the guide.",
      );

    const { data, error } = await supabase.rpc("customer_save_onboarding", {
      p_status: input.status,
    });
    const saved = result.safeParse(data);
    if (error || !saved.success)
      throw new AuthError(
        503,
        "We couldn't save your guide progress. Please try again.",
      );
    return { customerId: customer.id, status: saved.data };
  });
}
