import { test } from "node:test";
import assert from "node:assert/strict";
import {
  productInput,
  categoryInput,
  paymentInput,
  paymentMethodInput,
  quoteInput,
  blockInput,
  dateRange,
} from "../lib/cms/schemas";
const product = {
  name: "Cat",
  category_id: "00000000-0000-4000-8000-000000000001",
  description: "",
  tags: ["Gift", "gift", " Handmade "],
  stock: 1,
  price: 100,
  bestseller: false,
  is_active: true,
};
test("product text accepts the exact limits and rejects longer input", () => {
  assert.equal(
    productInput.safeParse({
      ...product,
      name: "Handcrafted pink crochet cat",
      description:
        "Soft cotton yarn with embroidered details and a handwoven scarf. "
          .repeat(2)
          .slice(0, 124),
    }).success,
    true,
  );
  assert.equal(
    productInput.safeParse({
      ...product,
      name: "Handcrafted pink crochet cats",
    }).success,
    false,
  );
  assert.equal(
    productInput.safeParse({
      ...product,
      description:
        "Soft cotton yarn with embroidered details and a handwoven scarf. "
          .repeat(2)
          .slice(0, 125),
    }).success,
    false,
  );
  assert.equal(
    categoryInput.safeParse({
      name: "Handcrafted pink crochet cats",
      slug: "category",
    }).success,
    true,
  );
});
test("product validation rejects invalid stock and precision, and normalizes tags", () => {
  assert.deepEqual(productInput.parse(product).tags, ["gift", "Handmade"]);
  for (const change of [
    { stock: -1 },
    { stock: 1.5 },
    { price: -1 },
    { price: 1.001 },
    { created_by: "spoof" },
    { product_code: "TAS-PR999" },
    { image_public_id: "spoof" },
  ]) {
    assert.equal(
      productInput.safeParse({ ...product, ...change }).success,
      false,
    );
  }
});
test("payment method validation accepts personal accounts and rejects unknown types", () => {
  const method = {
    provider: "bkash",
    account_name: "Store",
    account_number: "01700000001",
    is_active: true,
  };
  for (const account_type of ["merchant", "business", "personal"]) {
    assert.equal(
      paymentMethodInput.parse({ ...method, account_type }).account_type,
      account_type,
    );
  }
  assert.equal(
    paymentMethodInput.safeParse({ ...method, account_type: "unknown" })
      .success,
    false,
  );
});
test("sensitive decisions require prices, reasons and explicit verification", () => {
  assert.equal(
    paymentInput.safeParse({ status: "verified", confirmed: false }).success,
    false,
  );
  assert.equal(
    paymentInput.safeParse({
      status: "rejected",
      confirmed: false,
      reason: " ",
    }).success,
    false,
  );
  assert.equal(
    quoteInput.safeParse({ status: "accepted", quoted_price: 100 }).success,
    false,
  );
  assert.equal(
    quoteInput.safeParse({ status: "quoted", quoted_price: null }).success,
    false,
  );
  assert.equal(
    blockInput.safeParse({ is_blocked: true, reason: " " }).success,
    false,
  );
});
test("date ranges use inclusive Dhaka calendar dates with an exclusive end", () => {
  assert.deepEqual(
    dateRange(new URLSearchParams({ from: "2026-11-28", to: "2026-11-28" })),
    { from: "2026-11-27T18:00:00.000Z", to: "2026-11-28T18:00:00.000Z" },
  );
  for (const range of [
    { from: "2026-11-29", to: "2026-11-28" },
    { from: "2024-01-01", to: "2026-01-01" },
    { from: "2026-02-30", to: "2026-03-01" },
  ]) {
    assert.throws(() => dateRange(new URLSearchParams(range)));
  }
});
test("CMS rejects moderated product text and review notes", () => {
  for (const change of [
    { name: "qwerty" },
    { description: "Spam spam spam spam" },
    { tags: ["fuck"] },
  ]) {
    assert.equal(
      productInput.safeParse({ ...product, ...change }).success,
      false,
    );
  }
  assert.equal(
    quoteInput.safeParse({
      status: "rejected",
      quoted_price: null,
      admin_note: "!!!!!!!",
    }).success,
    false,
  );
});
