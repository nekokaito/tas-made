import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bangladeshDistricts,
  checkoutBill,
  deliveryDetails,
} from "@/lib/checkout";

const delivery = {
  name: "  Tas Customer  ",
  phone: "+880 1712-345678",
  email: "customer@example.com",
  address: "  10 Road, Block A  ",
};

test("the district list includes all 64 unique districts, including Dhaka", () => {
  assert.equal(new Set(bangladeshDistricts).size, 64);
  assert.ok(bangladeshDistricts.includes("Dhaka"));
});

test("checkout adds the selected delivery rate to the subtotal", () => {
  assert.deepEqual(checkoutBill(500.5, null), {
    subtotal: 500.5,
    delivery: null,
    total: 500.5,
  });
  assert.deepEqual(checkoutBill(500.5, "inside"), {
    subtotal: 500.5,
    delivery: 80,
    total: 580.5,
  });
  assert.deepEqual(checkoutBill(500.5, "outside"), {
    subtotal: 500.5,
    delivery: 130,
    total: 630.5,
  });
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
