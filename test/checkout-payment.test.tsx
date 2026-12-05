import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CheckoutPayment from "@/components/checkout/CheckoutPayment";

test("the checkout page fills a viewport and can grow with its content", () => {
  const styles = readFileSync(
    new URL("../components/checkout/checkout.module.css", import.meta.url),
    "utf8",
  );
  const page = styles.match(/\.page\s*\{([^}]+)\}/)?.[1] ?? "";
  assert.match(page, /min-height:\s*100svh;/);
  assert.doesNotMatch(page, /(?:^|\n)\s*height:/);
});

test("the bKash receiving account heading includes its decorative logo", () => {
  const markup = renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <CheckoutPayment
        order={{
          id: "94308d15-8af4-4ed0-9c61-86e5d56b23e7",
          reference: null,
          status: "draft",
          subtotal: 200,
          delivery: 80,
          total: 280,
          account: {
            name: "Tas Made",
            number: "01700000000",
            type: "merchant",
            active: true,
          },
          payment: null,
          items: [],
        }}
        onPayment={() => {}}
      />
    </QueryClientProvider>,
  );
  assert.match(
    markup,
    /<h3><img[^>]*alt=""[^>]*bkash-bird\.png[^>]*\/>bKash receiving account<\/h3>/,
  );
  assert.match(markup, /Submit payment and place order/);
  assert.doesNotMatch(markup, /Order reference|View my orders/);
});
