import { randomUUID } from "node:crypto";
import { requireCustomer } from "@/lib/auth/customer";
import { AuthError, authEndpoint, sameOrigin } from "@/lib/auth/http";
import { cleanupProfilePhoto } from "@/lib/auth/photo";
import { readImageForm, uploadImage } from "@/lib/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return authEndpoint(async () => {
    if (!sameOrigin(request))
      throw new AuthError(403, "Invalid request origin.");
    const { supabase, customer } = await requireCustomer();
    const current = await supabase
      .from("users")
      .select("updated_at")
      .eq("id", customer.id)
      .maybeSingle();
    if (current.error || !current.data)
      throw new AuthError(503, "We couldn't load your profile. Please retry.");
    const form = await readImageForm(request);
    const file = form.get("image");
    if (!(file instanceof File) || !file.size)
      throw new AuthError(400, "Choose a profile photo.");
    const publicId = `tasmade/users/${customer.id}/${randomUUID()}`;
    const asset = await uploadImage(file, publicId, {
      transformation: [
        { width: 512, height: 512, crop: "fill", gravity: "auto" },
      ],
    });
    const result = await supabase.rpc("customer_save_photo", {
      p_image_url: asset.secure_url,
      p_public_id: asset.public_id,
      p_expected: current.data.updated_at,
    });
    if (result.error) {
      await cleanupProfilePhoto(supabase, "users", customer.id, asset.public_id);
      if (result.error.code === "40001")
        throw new AuthError(
          409,
          "Your profile changed. Reload it before trying again.",
        );
      if (result.error.code === "42501")
        throw new AuthError(403, "Your account cannot update this photo.");
      throw new AuthError(503, "Your photo couldn't be saved. Please retry.");
    }
    if (result.data)
      await cleanupProfilePhoto(supabase, "users", customer.id, result.data);
    return { imageUrl: asset.secure_url };
  });
}
