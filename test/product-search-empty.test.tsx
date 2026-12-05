import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import ProductSearchEmpty from "@/components/products/ProductSearchEmpty";

test("the product search empty state pairs a decorative product icon with the status message", () => {
  const markup = renderToStaticMarkup(<ProductSearchEmpty />);

  assert.match(markup, /aria-hidden="true"[^>]*>.*lucide-package-search/);
  assert.match(
    markup,
    /role="status"[^>]*>No products match your search or category\.<\/p>/,
  );
});
