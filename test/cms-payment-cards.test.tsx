import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import PaymentCards from "@/components/cms/PaymentCards";
import PaymentStatus from "@/components/cms/PaymentStatus";
import type { CmsRow } from "@/lib/cms/client";

const payment: CmsRow = {
  id: "payment-1",
  order_number: "TAS-ORD001",
  receiver_number: "01700000000",
  sender_number: "01800000000",
  sender_profile: { name: "Paying Customer", image_url: "/pookie.png" },
  provider: "bkash",
  transaction_id: "ABC123",
  amount: 680,
  status: "pending",
  created_at: "2026-12-03T12:00:00Z",
};

test("phone payment cards preserve order search, sender, transaction, status and actions", () => {
  const markup = renderToStaticMarkup(
    <PaymentCards
      rows={[payment]}
      renderActions={() => <button type="button">View</button>}
    />,
  );
  assert.match(markup, /href="\/cms\/orders\?orderNumber=TAS-ORD001"/);
  assert.match(markup, /alt="Order customer profile picture"/);
  for (const text of [
    "md:hidden",
    "Sent by",
    "Paying Customer",
    "01800000000",
    "ABC123",
    "Pending",
    "bg-yellow-50",
    "View",
  ]) {
    assert.ok(markup.includes(text), `Missing ${text}`);
  }
  assert.doesNotMatch(markup, /<table/);
  assert.doesNotMatch(markup, /01700000000|Received by/);
});

test("a missing profile keeps the sending number visible", () => {
  const markup = renderToStaticMarkup(
    <PaymentCards
      rows={[{ ...payment, sender_profile: null }]}
      renderActions={() => null}
    />,
  );
  assert.match(markup, /01800000000/);
  assert.doesNotMatch(markup, /<img|undefined/);
});

test("payment badges display a readable status with a matching color", () => {
  for (const [status, color, text] of [
    ["verified", "green", "Verified"],
    ["rejected", "red", "Rejected"],
    ["pending", "yellow", "Pending"],
  ]) {
    const markup = renderToStaticMarkup(<PaymentStatus status={status} />);
    assert.match(markup, new RegExp(`bg-${color}-50`));
    assert.ok(markup.includes(text));
  }
});
