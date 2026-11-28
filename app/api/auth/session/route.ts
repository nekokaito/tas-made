import { createClient } from "@/lib/supabase/server";
import {
  requireCustomer,
  checkAuthError,
  signOutCustomer,
} from "@/lib/auth/customer";
import { AuthError, authEndpoint, readJson, sameOrigin } from "@/lib/auth/http";
import { customerLoginInput } from "@/lib/auth/schemas";

export const dynamic = "force-dynamic";

export async function GET() {
  return authEndpoint(async () => ({
    customer: (await requireCustomer()).customer,
  }));
}

export async function POST(request: Request) {
  return authEndpoint(async () => {
    if (!sameOrigin(request))
      throw new AuthError(403, "Invalid request origin.");
    const input = customerLoginInput.parse(await readJson(request));
    const supabase = await createClient();
    const result = await supabase.auth.signInWithPassword(input);
    checkAuthError(result.error);
    try {
      return { customer: (await requireCustomer(supabase)).customer };
    } catch (error) {
      await signOutCustomer(supabase);
      throw error;
    }
  });
}

export async function DELETE(request: Request) {
  return authEndpoint(async () => {
    if (!sameOrigin(request))
      throw new AuthError(403, "Invalid request origin.");
    await signOutCustomer(await createClient());
    return { authenticated: false };
  });
}
