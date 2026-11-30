import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { CustomRequestCards } from "../components/cms/custom-request-cards";
import type { CmsRow } from "../components/cms/client";
import { CustomRequestStatus } from "../components/cms/custom-request-status";
import { RequestProduct } from "../components/cms/request-product";

const row: CmsRow = {
  id: "request-1",
  product_code: "TAS-CS001",
  title: "A custom crochet cat",
  status: "ordered",
  reference_image_public_id: "private/reference",
  quoted_price: 1200,
  created_at: "2026-11-30T00:00:00Z",
  customer: {
    name: "Nadia",
    email: `${"long".repeat(30)}@example.com`,
    image_url: null,
  },
};

test("phone cards retain reference photos, requester details, quotes, dates and actions", () => {
  const seen: CmsRow[] = [];
  const markup = renderToStaticMarkup(
    <CustomRequestCards
      rows={[row]}
      renderActions={(record) => {
        seen.push(record);
        return <button type="button">View request</button>;
      }}
    />,
  );
  assert.deepEqual(seen, [row]);
  for (const text of [
    "Custom requests",
    "md:hidden",
    "min-w-0",
    "overflow-wrap:anywhere",
    "TAS-CS001",
    row.title as string,
    "Requested by",
    "Ordered by: Nadia",
    "Quoted price",
    "Requested on (Dhaka)",
    "View request",
    "/api/cms/reference/request-1?size=thumbnail",
    "/api/cms/reference/request-1?size=original",
  ])
    assert.ok(markup.includes(text), `Missing ${text}`);
  assert.match(markup, /loading="lazy"/);
  assert.doesNotMatch(markup, /<table/);
});

test("requests without photos or customer data keep their actions and readable fallbacks", () => {
  const markup = renderToStaticMarkup(
    <CustomRequestCards
      rows={[
        {
          ...row,
          reference_image_public_id: null,
          customer: null,
          status: "pending",
        },
      ]}
      renderActions={() => <button type="button">Review</button>}
    />,
  );
  assert.match(markup, /No image/);
  assert.match(markup, /Customer unavailable/);
  assert.match(markup, /Review/);
  assert.doesNotMatch(markup, /<img|Ordered by/);
});

test("custom request status colors retain readable labels in badges and phone cards", () => {
  for (const [status, color] of [
    ["rejected", "red"],
    ["accepted", "green"],
    ["pending", "yellow"],
  ]) {
    const badge = renderToStaticMarkup(<CustomRequestStatus status={status} />);
    const cards = renderToStaticMarkup(
      <CustomRequestCards
        rows={[{ ...row, status }]}
        renderActions={() => null}
      />,
    );
    for (const markup of [badge, cards]) {
      assert.ok(markup.includes(`bg-${color}-50`));
      assert.ok(markup.includes(`text-${color}-800`));
      assert.ok(markup.includes(status));
    }
  }
  assert.match(
    renderToStaticMarkup(<CustomRequestStatus status="quoted" />),
    /slate-50/,
  );
});

test("reference products show their name and picture with useful missing-data states", () => {
  const markup = renderToStaticMarkup(
    <RequestProduct
      product={{ name: "Crochet bunny", image_url: "/bunny.png" }}
    />,
  );
  assert.match(markup, /Reference product/);
  assert.match(markup, /Crochet bunny/);
  assert.match(markup, /alt="Crochet bunny"/);
  assert.match(markup, /bunny/);
  const noPhoto = renderToStaticMarkup(
    <RequestProduct product={{ name: "Crochet bunny", image_url: null }} />,
  );
  assert.match(noPhoto, /No image/);
  assert.doesNotMatch(noPhoto, /<img/);
  assert.match(
    renderToStaticMarkup(<RequestProduct product={null} />),
    /Product unavailable/,
  );
});
