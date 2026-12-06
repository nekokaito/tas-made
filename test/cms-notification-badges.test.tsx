import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  AppRouterContext,
  type AppRouterInstance,
} from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import CmsNotificationEmailSettings from "@/components/cms/CmsNotificationEmailSettings";
import CmsUnreadBadge from "@/components/cms/CmsUnreadBadge";
import { CmsShell } from "@/components/cms/shell";

test("unread badges are circular and keep large counts readable", () => {
  assert.equal(renderToStaticMarkup(<CmsUnreadBadge count={0} />), "");
  const small = renderToStaticMarkup(<CmsUnreadBadge count={12} />);
  assert.match(small, /\bh-5\b.*\brounded-full\b.*\bw-5\b/);
  const large = renderToStaticMarkup(<CmsUnreadBadge count={105} />);
  assert.match(large, /aria-hidden="true">99\+<\/span>/);
  assert.match(large, /class="sr-only">105 unread<\/span>/);
});

test("the mobile Alerts tab and header bell use the same unread total", () => {
  const queryClient = new QueryClient();
  queryClient.setQueryData(["cms", "notifications", "admin", "summary"], {
    newest: null,
    counts: { notifications: 105, orders: 3, payments: 1, "custom-orders": 0 },
  });

  const markup = renderToStaticMarkup(
    <QueryClientProvider client={queryClient}>
      <AppRouterContext.Provider value={{} as AppRouterInstance}>
        <PathnameContext.Provider value="/cms/notifications">
          <CmsShell
            adminId="admin"
            profile={{
              name: "Admin",
              email: "admin@example.invalid",
              phone: null,
              image_url: null,
            }}
          >
            <div />
          </CmsShell>
        </PathnameContext.Provider>
      </AppRouterContext.Provider>
    </QueryClientProvider>,
  );

  assert.match(markup, /aria-label="Notifications, 105 unread"/);
  const nav =
    markup.match(
      /<nav aria-label="CMS quick navigation"[^>]*>.*?<\/nav>/,
    )?.[0] ?? "";
  assert.match(
    nav,
    /aria-current="page"[^>]*href="\/cms\/notifications"[^>]*>.*?105 unread.*?Alerts<\/a>/,
  );
  assert.match(nav, /^<nav[^>]*\bgrid-cols-5\b[^>]*\brounded-full\b/);
  assert.match(
    nav,
    /aria-current="page"[^>]*\brounded-full\b[^>]*href="\/cms\/notifications"/,
  );
  assert.match(nav, /href="\/cms\/orders"[^>]*>.*?3 unread.*?Orders<\/a>/);
  assert.doesNotMatch(nav, /href="\/cms\/products"/);
  assert.match(markup, /href="\/cms\/products"/);
});

test("email settings show the saved address without delivery diagnostics", () => {
  const client = new QueryClient();
  client.setQueryData(["cms", "additional", "notification-email", ""], {
    email: "alerts@example.invalid",
    configured: true,
    pending: 4,
    failed: 0,
    lastSentAt: "2026-12-06T11:52:00Z",
    lastError: "Check the Gmail authorization for the CMS sender.",
  });
  const markup = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <CmsNotificationEmailSettings />
    </QueryClientProvider>,
  );
  assert.match(markup, /alerts@example.invalid/);
  assert.match(markup, /Save notification email/);
  assert.doesNotMatch(markup, /queued|failed|Last accepted|Gmail authorization|Refresh status/i);
});
