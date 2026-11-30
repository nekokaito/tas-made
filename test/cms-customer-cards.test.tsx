import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { CustomerCards } from "../components/cms/customer-cards";
import { display, type CmsRow } from "../components/cms/client";

const customer: CmsRow = {
  id: "customer-1",
  name: "Nadia",
  email: `${"long".repeat(30)}@example.com`,
  phone: "01700000000",
  image_url: "https://res.cloudinary.com/shop/image/upload/v1/customer.jpg",
  is_blocked: false,
  created_at: "2026-11-30T00:00:00Z",
};

test("phone customer cards retain profile photos, contact details, status, registration and actions", () => {
  const seen: CmsRow[] = [];
  const markup = renderToStaticMarkup(
    <CustomerCards
      rows={[customer]}
      renderActions={(row) => {
        seen.push(row);
        return (
          <>
            <button type="button">View</button>
            <button type="button">Block</button>
          </>
        );
      }}
    />,
  );
  assert.deepEqual(seen, [customer]);
  for (const text of [
    "Customers",
    "md:hidden",
    "min-w-0",
    "overflow-wrap:anywhere",
    "Nadia",
    customer.email as string,
    customer.phone as string,
    "Active",
    "Registered (Dhaka)",
    display(customer.created_at, "created_at"),
    "View",
    "Block",
    "q_20/f_auto",
  ])
    assert.ok(markup.includes(text), `Missing ${text}`);
  assert.match(markup, /loading="lazy"/);
  assert.doesNotMatch(markup, /<table/);
});

test("blocked customers without photos or phone numbers retain their unblock action", () => {
  const markup = renderToStaticMarkup(
    <CustomerCards
      rows={[{ ...customer, is_blocked: true, image_url: null, phone: null }]}
      renderActions={() => <button type="button">Unblock</button>}
    />,
  );
  assert.match(markup, /Blocked/);
  assert.match(markup, /Unblock/);
  assert.match(markup, /No profile picture/);
  assert.match(markup, /Phone/);
  assert.doesNotMatch(markup, /<img|>null<|>undefined</);
});
