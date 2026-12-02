import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { mock } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CustomRequestPage from "@/app/custom-order/[productCode]/page";
import NotificationList from "@/components/shared/NotificationList";

mock.module("next/navigation", () => ({
  useRouter: () => ({ push: mock() }),
}));

test("notification icons share the surrounding color and preserve status text", () => {
  const cases = [
    ["Custom request rejected", "circle-x"],
    ["You accepted the quote", "circle-check"],
    ["Your custom quote is ready", "file-text"],
    ["Custom request pending", "clock3"],
    ["Order placed", "package"],
    ["Store update", "bell"],
  ];

  for (const [title, icon] of cases) {
    const markup = renderToStaticMarkup(
      <NotificationList
        items={[
          {
            id: "notice-1",
            title,
            message: "Review the details in your account.",
            created_at: "2026-12-02T09:00:00Z",
            is_read: false,
            customRequest: null,
          },
        ]}
      />,
    );

    const svg = markup.match(/<svg\b[^>]*>/)?.[0];
    assert.ok(svg);
    assert.match(svg, new RegExp(`\\blucide-${icon}\\b`));
    assert.match(svg, /\btext-current\b/);
    assert.match(svg, /stroke="currentColor"/);
    assert.match(svg, /aria-hidden="true"/);
    assert.ok(markup.includes(title));
    assert.ok(markup.includes("Review the details in your account."));
    assert.ok(markup.includes("Unread"));
  }
});

test("a rejected notice links to the specific request detail by custom product ID", async () => {
  const rejected = {
    id: "request-2",
    product_code: "TAS-CS002",
    title: "Crochet cat",
    description: "A blue crochet cat",
    reference_product_id: null,
    quoted_price: null,
    admin_note: "We cannot make this design.",
    created_at: "2026-12-02T09:00:00Z",
    accepted_at: null,
    status: "rejected",
    hasImage: false,
  };
  const markup = renderToStaticMarkup(
    <NotificationList
      items={[
        {
          id: "notice-2",
          title: "Custom request rejected",
          message: rejected.admin_note,
          created_at: rejected.created_at,
          is_read: false,
          customRequest: {
            title: rejected.title,
            product_code: rejected.product_code,
          },
        },
      ]}
    />,
  );
  assert.match(
    markup,
    /Crochet cat <a[^>]*href="([^\"]+)"[^>]*>#TAS-CS002<\/a>/,
  );
  const href = markup.match(/href="([^\"]+)"/)?.[1];
  assert.equal(href, "/custom-order/TAS-CS002");
  const productCode = href.split("/").at(-1);
  const cache = new QueryClient();
  cache.setQueryData(["customer", "session"], {
    customer: { id: "customer-1" },
  });
  cache.setQueryData(["customer", "custom-orders", "customer-1", productCode], {
    customerId: "customer-1",
    orders: [
      {
        ...rejected,
        id: "request-1",
        product_code: "TAS-CS001",
        title: "Another custom request",
      },
      rejected,
    ],
  });
  const page = await CustomRequestPage({
    params: Promise.resolve({ productCode }),
  });
  const detail = renderToStaticMarkup(
    <QueryClientProvider client={cache}>{page}</QueryClientProvider>,
  );
  assert.match(detail, /id="detail-title"[^>]*>Crochet cat<\/h1>/);
  assert.match(detail, /Product ID: TAS-CS002/);
  assert.match(detail, /We cannot make this design\./);
  assert.doesNotMatch(detail, /Another custom request/);
});
