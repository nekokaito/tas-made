import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { mock } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as Tooltip from "@radix-ui/react-tooltip";
import CustomRequestPage from "@/app/custom-order/[productCode]/page";
import CustomerProfile from "@/components/profile/CustomerProfile";
import NotificationEmailSettings from "@/components/profile/NotificationEmailSettings";
import NotificationHistory from "@/components/profile/NotificationHistory";
import BottomNav from "@/components/shared/bottom-nav";
import Header from "@/components/shared/navbar";
import NotificationBell from "@/components/shared/NotificationBell";
import NotificationList from "@/components/shared/NotificationList";

const usePathname = mock(() => "/");
mock.module("next/navigation", () => ({
  usePathname,
  useRouter: () => ({ push: mock() }),
}));

test("profile notification panels have distinct keys and reset on account changes", () => {
  const notificationKeys = (id) =>
    CustomerProfile({ customer: { id, created_at: "2026-12-01" } })
      .props.children.filter(
        ({ type }) =>
          type === NotificationEmailSettings || type === NotificationHistory,
      )
      .map(({ key }) => key);

  const keys = notificationKeys("customer-1");
  assert.equal(new Set(keys).size, 2);
  assert.ok(keys.every(Boolean));
  assert.deepEqual(notificationKeys("customer-1"), keys);
  assert.ok(notificationKeys("customer-2").every((key) => !keys.includes(key)));
});

test("the navbar identifies Profile as the current page when entered", () => {
  const cache = new QueryClient();
  cache.setQueryData(["customer", "session"], {
    customer: { id: "customer-1" },
  });
  const renderHeader = () =>
    renderToStaticMarkup(
      <QueryClientProvider client={cache}>
        <Header />
      </QueryClientProvider>,
    );
  const currentProfile =
    /<a\b(?=[^>]*aria-label="Your profile")(?=[^>]*aria-current="page")/;

  assert.doesNotMatch(renderHeader(), currentProfile);
  usePathname.mockReturnValueOnce("/profile");
  assert.match(renderHeader(), currentProfile);
});

test("the header offers login to guests and the mobile bar reserves Profile for customers", () => {
  const cache = new QueryClient();
  const render = (Component) =>
    renderToStaticMarkup(
      <QueryClientProvider client={cache}>
        <Component />
      </QueryClientProvider>,
    );
  const profileLink = /<a\b[^>]*href="\/profile"/;
  const loginLink = /<a\b[^>]*href="\/login"[^>]*><span>Login<\/span><\/a>/;

  assert.doesNotMatch(render(Header), loginLink);
  cache.setQueryData(["customer", "session"], null);
  assert.match(render(Header), loginLink);
  assert.doesNotMatch(render(Header), profileLink);
  assert.doesNotMatch(render(BottomNav), profileLink);

  cache.setQueryData(["customer", "session"], {
    customer: { id: "customer-1" },
  });
  assert.doesNotMatch(render(Header), loginLink);
  assert.match(render(Header), profileLink);
  assert.match(render(BottomNav), profileLink);
});

test("the navbar bell labels the unread count once and renders it as a visual badge", () => {
  const cache = new QueryClient();
  const customerId = "customer-1";
  cache.setQueryData(["customer", "session"], { customer: { id: customerId } });
  cache.setQueryData(["customer", "notifications", customerId, "unread", 1], {
    customerId,
    items: [],
    count: 2,
    hasMore: false,
  });
  const markup = renderToStaticMarkup(
    <QueryClientProvider client={cache}>
      <Tooltip.Provider>
        <NotificationBell />
      </Tooltip.Provider>
    </QueryClientProvider>,
  );
  assert.match(markup, /aria-label="Notifications, 2 unread"/);
  assert.match(markup, /<span aria-hidden="true"[^>]*>2<\/span>/);
});

test("the dropdown list reports when there are no unread notifications", () => {
  const markup = renderToStaticMarkup(
    <NotificationList
      items={[]}
      animateRemoval
      emptyMessage="No unread notifications."
    />,
  );
  assert.match(markup, /role="status"[^>]*>No unread notifications\./);
});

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
            is_product_request: false,
            referenceProduct: null,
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

test("quote-ready notices name the product and link to the exact request", () => {
  const cases = [
    [{ is_product_request: false, referenceProduct: null }, "#TAS-CS005"],
    [
      { is_product_request: true, referenceProduct: { product_code: "TAS-PR004" } },
      "#TAS-PR004",
    ],
    [{ is_product_request: true, referenceProduct: null }, "View request"],
  ];
  for (const [reference, label] of cases) {
    const markup = renderToStaticMarkup(
      <NotificationList
        items={[
          {
            id: "quote-1",
            title: "Your custom quote is ready",
            message: "Review the proposed price.",
            created_at: "2026-12-02T09:00:00Z",
            is_read: false,
            customRequest: {
              title: "Crochet bunny",
              product_code: "TAS-CS005",
              ...reference,
            },
          },
        ]}
      />,
    );
    assert.match(markup, /Crochet bunny <a[^>]*href="\/custom-order\/TAS-CS005"/);
    assert.ok(markup.includes(`>${label}</a>`));
  }
});
