import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import NewArrivals from "@/components/home/new-arrivals";
import Loading from "../app/loading";
import SiteLoader from "../components/shared/site-loader";
import CatalogState from "../components/products/catalog-state";
import type { useCatalog } from "@/hooks/useCatalog";

test("page loaders share fixed viewport centering", () => {
  const css = readFileSync(
    new URL("../components/shared/site-loader.module.css", import.meta.url),
    "utf8",
  );
  const loader = css.match(/\.loader\s*\{([^}]+)\}/)?.[1] ?? "";
  const inline = css.match(/\.inline\s*\{([^}]+)\}/)?.[1] ?? "";
  assert.match(loader, /position:\s*fixed;/);
  assert.match(loader, /inset:\s*0;/);
  assert.match(loader, /place-items:\s*center;/);
  assert.match(inline, /background:\s*transparent;/);
  assert.doesNotMatch(inline, /\b(?:position|inset|place-items)\s*:/);
});

test("the yarn loader announces its contextual label and keeps visible text short", () => {
  const markup = renderToStaticMarkup(
    <SiteLoader label="Loading your orders…" />,
  );
  assert.match(markup, /role="status"/);
  assert.match(markup, /aria-live="polite"/);
  assert.match(markup, /aria-atomic="true"/);
  assert.equal((markup.match(/Loading your orders…/g) ?? []).length, 1);
  assert.match(markup, /class="sr-only">Loading your orders…/);
  assert.match(markup, /aria-hidden="true"/);
  assert.match(markup, /<svg[^>]*focusable="false"/);
  assert.match(markup, /<circle/);
  assert.match(markup, />Loading…<\/span>/);
  assert.doesNotMatch(markup, /One stitch at a time|tas-logo|<img/);
  assert.doesNotMatch(markup, /<button|<a /);
});

test("compact waits reuse the yarn illustration and minimal loading text", () => {
  const markup = renderToStaticMarkup(
    <SiteLoader label="Loading categories…" compact />,
  );
  assert.match(markup, /Loading categories…/);
  assert.match(markup, /role="status"/);
  assert.match(markup, /<svg/);
  assert.doesNotMatch(markup, /One stitch at a time/);
});

function catalogState(overrides: Record<string, unknown> = {}) {
  return {
    isPending: false,
    isError: false,
    isFetching: false,
    data: { products: [] },
    ...overrides,
  } as unknown as ReturnType<typeof useCatalog>;
}

test("catalog waits use the loader while errors, empty results and ready content remain distinct", () => {
  const render = (query: ReturnType<typeof useCatalog>) =>
    renderToStaticMarkup(
      <CatalogState query={query} emptyMessage="No products yet">
        <h2>Products ready</h2>
      </CatalogState>,
    );
  const pending = render(catalogState({ isPending: true }));
  assert.match(pending, /Gathering your handmade favorites…/);
  assert.doesNotMatch(pending, /Products ready|No products yet/);
  const failed = render(catalogState({ isError: true, data: undefined }));
  assert.match(failed, /role="alert"/);
  assert.match(failed, /Try again/);
  assert.doesNotMatch(failed, /One stitch at a time/);
  assert.match(render(catalogState()), /No products yet/);
  const ready = render(
    catalogState({ data: { products: [{ id: "product" }] }, isFetching: true }),
  );
  assert.match(ready, /Products ready/);
  assert.doesNotMatch(ready, /One stitch at a time/);
});

test("a background catalog failure keeps the displayed products", () => {
  const markup = renderToStaticMarkup(
    <CatalogState
      query={catalogState({
        isError: true,
        data: { products: [{ id: "product" }] },
      })}
    >
      <h2>Products ready</h2>
    </CatalogState>,
  );
  assert.match(markup, /Products ready/);
  assert.doesNotMatch(markup, /role="alert"|role="status"/);
});

test("the homepage covers the first catalog load with a solid viewport loader", () => {
  const queryClient = new QueryClient();
  const render = () =>
    renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <NewArrivals />
      </QueryClientProvider>,
    );

  const pending = render();
  assert.match(pending, /role="status"/);
  assert.match(pending, /Loading the homepage…/);
  assert.doesNotMatch(pending, /New products are coming soon/);

  queryClient.setQueryData(["catalog"], { products: [], revision: "test" });
  const settled = render();
  assert.doesNotMatch(settled, /Loading the homepage…/);
  assert.match(settled, /New products are coming soon/);
});

test("route loading reserves viewport height and keeps the footer hidden during transitions", () => {
  const markup = renderToStaticMarkup(<Loading />);
  assert.match(markup, /class="min-h-dvh"/);
  assert.match(markup, /data-page-loading/);
  assert.match(markup, /Loading page/);

  const css = readFileSync(
    new URL("../app/globals.css", import.meta.url),
    "utf8",
  );
  assert.match(
    css,
    /body:has\(\[data-page-loading\]\)\s*>\s*footer\s*\{[^}]*visibility:\s*hidden/,
  );
});
