import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { CustomRequestCards } from "../components/cms/custom-request-cards";
import type { CmsRow } from "../components/cms/client";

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
