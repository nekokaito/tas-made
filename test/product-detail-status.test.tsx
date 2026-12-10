import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  AppRouterContext,
  type AppRouterInstance,
} from "next/dist/shared/lib/app-router-context.shared-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import ProductDetail from "@/components/products/product-detail";
import { customerSessionOptions } from "@/hooks/useCustomerSession";
import { productImagePlaceholder } from "@/lib/product-images";

function renderProduct(stock: number, isBestSeller: boolean) {
  const product = {
    id: "cat",
    name: "Crochet cat",
    image: "",
    price: 450,
    stock,
    isBestSeller,
  };
  const client = new QueryClient();
  client.setQueryData(["catalog"], { products: [product], revision: "test" });
  client.setQueryData(customerSessionOptions.queryKey, null);

  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <AppRouterContext.Provider value={{} as AppRouterInstance}>
        <ProductDetail productId={product.id} />
      </AppRouterContext.Provider>
    </QueryClientProvider>,
  );
}

test("an out-of-stock bestseller shows the badge and a single stock note with the remake action", () => {
  const markup = renderProduct(0, true);
  assert.match(markup, /<span>Best seller<\/span>/);
  assert.equal((markup.match(/>Out of stock<\/p>/g) ?? []).length, 1);
  assert.match(markup, /href="\/login">Request additional<\/a>/);
  assert.doesNotMatch(markup, /<span>Add to bag<\/span>/);
});

test("stock and bestseller labels depend on their own product fields", () => {
  const bestseller = renderProduct(2, true);
  assert.match(bestseller, /<span>Best seller<\/span>/);
  assert.match(bestseller, /<span>Add to bag<\/span>/);
  assert.doesNotMatch(bestseller, /Out of stock/);

  const outOfStock = renderProduct(0, false);
  assert.match(outOfStock, />Out of stock<\/p>/);
  assert.doesNotMatch(outOfStock, /Best seller/);
});

test("product details render the public fallback for a missing image", () => {
  assert.ok(renderProduct(2, false).includes(productImagePlaceholder));
});
