import { test } from "node:test";
import assert from "node:assert/strict";
import { statSync } from "node:fs";
import {
  productGridImageLoader,
  productImagePlaceholder,
} from "../lib/product-images";

test("grid images use responsive Cloudinary widths and balanced compression", () => {
  const src = "https://res.cloudinary.com/shop/image/upload/v123/product.png";
  for (const width of [384, 640, 1080])
    assert.equal(
      productGridImageLoader({ src, width }),
      `https://res.cloudinary.com/shop/image/upload/c_limit,w_${width}/q_auto:good/f_auto/v123/product.png`,
    );
  assert.equal(
    src,
    "https://res.cloudinary.com/shop/image/upload/v123/product.png",
  );
});

test("grid transformations preserve local placeholders and other delivery types", () => {
  for (const src of [
    productImagePlaceholder,
    "https://example.com/image/upload/photo.png",
    "https://res.cloudinary.com.evil.test/shop/image/upload/photo.png",
    "https://res.cloudinary.com/shop/image/authenticated/photo.png",
  ])
    assert.equal(productGridImageLoader({ src, width: 640 }), src);
});

test("the product image fallback resolves to a public asset", () => {
  const file = new URL(`../public${productImagePlaceholder}`, import.meta.url);
  assert.ok(statSync(file).isFile());
});
