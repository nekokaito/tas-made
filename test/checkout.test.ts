import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bangladeshDistricts,
  checkoutBill,
  deliveryDetails,
} from "@/lib/checkout";
import { checkoutPayment, checkoutReturnPath } from "@/lib/checkout-payment";
import { deliveryRateSettings } from "@/lib/delivery-rates";

const delivery = {
  name: "  Tas Customer  ",
  phone: "+880 1712-345678",
  email: "customer@example.com",
  address: "  10 Road, Block A  ",
};

test("bKash details normalize retry inputs and checkout login accepts only order IDs", () => {
  const id = "94308d15-8af4-4ed0-9c61-86e5d56b23e7";
  const input = { id, sender: " 01700000000 ", transaction: " ab124 " };
  assert.deepEqual(checkoutPayment.parse(input), {
    id,
    sender: "01700000000",
    transaction: "AB124",
  });
  assert.equal(
    checkoutPayment.safeParse({ ...input, sender: "0170000000" }).success,
    false,
  );
  assert.equal(
    checkoutPayment.safeParse({ ...input, amount: 1 }).success,
    false,
  );
  assert.equal(checkoutReturnPath(id, undefined), `/checkout?order=${id}`);
  assert.equal(
    checkoutReturnPath("//other.site", id),
    `/checkout?attempt=${id}`,
  );
});

test("the district list includes all 64 unique districts, including Dhaka", () => {
  assert.equal(new Set(bangladeshDistricts).size, 64);
  assert.ok(bangladeshDistricts.includes("Dhaka"));
});

test("checkout adds the selected delivery rate to the subtotal", () => {
  const rates = { inside: 92.75, outside: 0 };
  assert.deepEqual(checkoutBill(500.5, null, rates), {
    subtotal: 500.5,
    delivery: null,
    total: 500.5,
  });
  assert.deepEqual(checkoutBill(500.5, "inside", rates), {
    subtotal: 500.5,
    delivery: 92.75,
    total: 593.25,
  });
  assert.deepEqual(checkoutBill(500.5, "outside", rates), {
    subtotal: 500.5,
    delivery: 0,
    total: 500.5,
  });
});

test("delivery settings accept free delivery and BDT cents and reject invalid rates", () => {
  const rates = { inside: 0, outside: 150.25, version: 1 };
  assert.deepEqual(deliveryRateSettings.parse(rates), rates);
  for (const inside of [-1, 20.125, 100000000, null, "40"])
    assert.equal(
      deliveryRateSettings.safeParse({ ...rates, inside }).success,
      false,
    );
});

test("the delivery review validates editable contact details and requires a district outside Dhaka", () => {
  const outside = { ...delivery, zone: "outside" };
  assert.equal(deliveryDetails.safeParse(outside).success, false);
  assert.equal(
    deliveryDetails.safeParse({ ...outside, district: "Unknown" }).success,
    false,
  );
  assert.deepEqual(deliveryDetails.parse({ ...outside, district: "Dhaka" }), {
    ...outside,
    name: "Tas Customer",
    address: "10 Road, Block A",
    district: "Dhaka",
  });
  const inside = { ...delivery, zone: "inside" };
  assert.equal(deliveryDetails.parse(inside).district, undefined);
  for (const invalid of [
    { name: " " },
    { address: " " },
    { phone: "abc" },
    { email: "invalid" },
    { zone: "unknown" },
  ]) {
    assert.equal(
      deliveryDetails.safeParse({ ...inside, ...invalid }).success,
      false,
    );
  }
});
