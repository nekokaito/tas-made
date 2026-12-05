import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import CmsMetricCards from "@/components/cms/CmsMetricCards";
import { currency } from "@/lib/cms/client";

const metrics = {
  customers: 10,
  active_products: 20,
  pending_orders: 0,
  completed_orders: 30,
  not_completed_orders: 2,
  pending_requests: 4,
  pending_payments: 5,
  paid_unsuccessful_orders: 6,
  page_views: 100,
  sessions: 25,
  verified_gross_receipts: 540,
};

test("each CMS dashboard metric has its own decorative icon", () => {
  const markup = renderToStaticMarkup(
    <CmsMetricCards metrics={metrics} analytics={false} />,
  );
  const icons = Array.from(
    markup.matchAll(
      /<svg[^>]*class="lucide (lucide-[\w-]+)[^"]*"[^>]*aria-hidden="true"/g,
    ),
    ([, icon]) => icon,
  );
  assert.equal(icons.length, Object.keys(metrics).length);
  assert.equal(new Set(icons).size, icons.length);
  assert.match(markup, /lucide-package-check.*Active products/);
  assert.match(markup, /lucide-clock .*Pending orders<\/p><p[^>]*>0<\/p>/);
  assert.match(markup, /lucide-truck.*Delivered orders/);
});

test("analytics keeps its three metrics with icons and formats receipts in BDT", () => {
  const markup = renderToStaticMarkup(
    <CmsMetricCards metrics={metrics} analytics />,
  );
  assert.equal((markup.match(/<svg /g) ?? []).length, 3);
  assert.match(markup, /Page views/);
  assert.match(markup, /Approximate unique sessions/);
  assert.ok(markup.includes(currency.format(metrics.verified_gross_receipts)));
  assert.doesNotMatch(markup, /Pending orders/);
});
