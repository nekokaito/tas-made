import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const cookieName = "tas-cms-session";
export const sessionSeconds = 60 * 60 * 8;
export function configured() {
  return (process.env.CMS_PASSWORD?.length ?? 0) >= 12;
}
function signature(value: string) {
  return createHmac("sha256", process.env.CMS_PASSWORD || "")
    .update(value)
    .digest("hex");
}
export function equal(a: string, b: string) {
  const left = Buffer.from(signature(a));
  const right = Buffer.from(signature(b));
  return timingSafeEqual(left, right);
}
export function issueSession() {
  const expiry = String(Date.now() + sessionSeconds * 1000);
  return `${expiry}.${signature(expiry)}`;
}
export async function authenticated() {
  if (!configured()) return false;
  const value = (await cookies()).get(cookieName)?.value || "";
  const [expiry, mac] = value.split(".");
  return !!mac && Number(expiry) > Date.now() && equal(mac, signature(expiry));
}
export function sameOrigin(request: Request) {
  return request.headers.get("origin") === new URL(request.url).origin;
}
