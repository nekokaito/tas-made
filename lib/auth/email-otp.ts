import "server-only";
import type { createClient } from "@/lib/supabase/server";
import {
  checkAuthError,
  requireRegisteredCustomer,
  signOutCustomer,
} from "./customer";
import { AuthError } from "./http";

export async function verifyCustomerEmailOtp(
  supabase: Awaited<ReturnType<typeof createClient>>,
  input: { email: string; token: string },
  type: "email" | "recovery",
) {
  const { data, error } = await supabase.auth.verifyOtp({ ...input, type });
  if (
    error &&
    (error.code === "otp_expired" ||
      error.code === "access_denied" ||
      error.status === 400 ||
      error.status === 403 ||
      error.status === 422)
  )
    throw new AuthError(
      400,
      "This code is incorrect, expired, or already used. Check the latest email or request a new code.",
    );
  checkAuthError(error);
  if (!data.session)
    throw new AuthError(
      503,
      "We couldn't start a verified session. Request a new code and try again.",
    );

  try {
    return await requireRegisteredCustomer(supabase);
  } catch (error) {
    await signOutCustomer(supabase);
    throw error;
  }
}
