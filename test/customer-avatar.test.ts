import { test } from "node:test";
import assert from "node:assert/strict";
import { customerPhotoUrl } from "../lib/auth/avatar";

test("profile photos use small Cloudinary delivery variants with reduced quality", () => {
  const original =
    "https://res.cloudinary.com/shop/image/upload/v123/tasmade/users/avatar.jpg";
  for (const size of [64, 192] as const) {
    assert.equal(
      customerPhotoUrl(original, size),
      `https://res.cloudinary.com/shop/image/upload/c_fill,g_auto,w_${size},h_${size}/q_auto:eco/f_auto/v123/tasmade/users/avatar.jpg`,
    );
  }
});

test("photo optimization preserves previews and non-Cloudinary URLs", () => {
  for (const url of [
    "blob:http://localhost/preview",
    "/avatar.png",
    "https://example.com/image/upload/avatar.jpg",
    "https://res.cloudinary.com.evil.test/shop/image/upload/avatar.jpg",
    "https://res.cloudinary.com/shop/image/authenticated/avatar.jpg",
  ])
    assert.equal(customerPhotoUrl(url, 64), url);
});
