import { test } from "node:test";
import assert from "node:assert/strict";
import {
  productHref,
  productCodeFromSlug,
  isProductPath,
} from "../lib/product-url";

test("product links combine the public code and safe name", () => {
  assert.equal(
    productHref({ id: "uuid", productCode: "TAS-PR001", name: "Billu" }),
    "/tas-pr001_billu",
  );
  assert.equal(
    productHref({
      id: "uuid",
      productCode: "TAS-PR1000",
      name: "  Billu / Cat & Friends! ",
    }),
    "/tas-pr1000_billu-cat-friends",
  );
  assert.equal(
    productHref({ id: "uuid", productCode: "TAS-PR001", name: "!!!" }),
    "/tas-pr001_product",
  );
  assert.equal(
    productHref({ id: "uuid", name: "Old bag item" }),
    "/product/uuid",
  );
  const unicodeUrl = productHref({
    id: "uuid",
    productCode: "TAS-PR001",
    name: "বিড়াল",
  });
  assert.equal(
    productCodeFromSlug(decodeURIComponent(unicodeUrl.slice(1))),
    "TAS-PR001",
  );
});

test("product codes resolve independently of name changes and static routes are excluded", () => {
  assert.equal(productCodeFromSlug("tas-pr001_billu"), "TAS-PR001");
  assert.equal(productCodeFromSlug("tas-pr001_old-name"), "TAS-PR001");
  for (const path of ["/tas-pr001_billu", "/product/uuid", "/tas-pr1000_cat/"])
    assert.equal(isProductPath(path), true);
  for (const path of [
    "/cms",
    "/products",
    "/wishlist",
    "/bag",
    "/tas-pr001_",
    "/tas-pr001_cat/extra",
  ])
    assert.equal(isProductPath(path), false);
});
