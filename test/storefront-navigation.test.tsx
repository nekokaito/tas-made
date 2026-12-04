import assert from "node:assert/strict";
import { test } from "node:test";
import {
  AppRouterContext,
  type AppRouterInstance,
} from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ForgotPasswordPage from "@/app/forgot-password/page";
import LoginPage from "@/app/login/page";
import SignupPage from "@/app/signup/page";
import BottomNav from "@/components/shared/bottom-nav";
import Header from "@/components/shared/navbar";
import { Providers } from "@/context/providers";
import { customerSessionOptions } from "@/hooks/useCustomerSession";

type Session = Awaited<ReturnType<typeof customerSessionOptions.queryFn>>;

const router: AppRouterInstance = {
  back() {},
  forward() {},
  refresh() {},
  push() {},
  replace() {},
  prefetch() {},
  bfcacheId: "test",
};

const signedIn: Session = {
  customer: {
    id: "customer",
    name: "Customer",
    email: "customer@example.com",
    phone: null,
    image_url: null,
    created_at: "2026-12-01T00:00:00Z",
  },
  expiresAt: Date.now() + 60_000,
};

function renderNavigation(session?: Session) {
  const client = new QueryClient();
  client.setQueryData(customerSessionOptions.queryKey, session);
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <AppRouterContext.Provider value={router}>
        <Header />
        <BottomNav />
      </AppRouterContext.Provider>
    </QueryClientProvider>,
  );
}

test("storefront navigation hides favorites and notifications for guests and pending sessions", () => {
  for (const session of [null, undefined]) {
    const markup = renderNavigation(session);
    assert.doesNotMatch(markup, /href="\/wishlist"|aria-label="Notifications,/);
    assert.match(markup, /data-bag-target="desktop"/);
    assert.match(markup, /data-bag-target="mobile"/);
  }
});

test("storefront navigation shows favorites and notifications for signed-in customers", () => {
  const markup = renderNavigation(signedIn);
  assert.equal(markup.match(/href="\/wishlist"/g)?.length, 2);
  assert.match(markup, /data-favorite-target="mobile"/);
  assert.match(markup, /aria-label="Notifications, 0 unread"/);
});

test("login, sign-up and password recovery use the storefront layout without an in-page wordmark", async () => {
  const authPages = [
    ["/login", await LoginPage({ searchParams: Promise.resolve({}) })],
    ["/signup", await SignupPage({ searchParams: Promise.resolve({}) })],
    ["/forgot-password", <ForgotPasswordPage key="forgot-password" />],
  ] as const;

  for (const [pathname, page] of authPages) {
    const markup = renderToStaticMarkup(
      <AppRouterContext.Provider value={router}>
        <PathnameContext.Provider value={pathname}>
          <Providers>{page}</Providers>
        </PathnameContext.Provider>
      </AppRouterContext.Provider>,
    );

    assert.match(markup, /<header[^>]+data-sound-nav/, pathname);
    assert.match(markup, /<\/main>[\s\S]*<footer\b/, pathname);
    assert.match(markup, /data-bag-target="mobile"/, pathname);
    assert.equal(
      markup.includes('aria-label="Continue with Google"'),
      pathname !== "/forgot-password",
    );
    assert.match(markup, /plushie\.png/, pathname);
    assert.match(
      markup,
      /alt="A handmade crochet bunny with a burgundy bow"/,
      pathname,
    );
    assert.doesNotMatch(
      markup,
      /tas made<span>|Back to the shop|MADE SLOWLY\. LOVED FOREVER\./i,
      pathname,
    );
  }
});
