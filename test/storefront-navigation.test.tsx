import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
import ReelStory from "@/components/home/reel-story";
import SparkleButton from "@/components/shared/SparkleButton";
import BottomNav from "@/components/shared/bottom-nav";
import { SidebarNavigation } from "@/components/shared/mobile-sidebar";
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

test("the homepage reel story links to the custom-order page with decorative sparkles", () => {
  const markup = renderToStaticMarkup(<ReelStory />);
  assert.match(
    markup,
    /<a\b[^>]*href="\/custom-order"[^>]*><span[^>]*aria-hidden="true">(?:<span data-button-star="true"><\/span>){3}<\/span><svg[^>]*aria-hidden="true"[^>]*>.*?<\/svg>Make Your Custom Order<\/a>/,
  );
});

test("the homepage reel story centers its custom-order link on phones", () => {
  const markup = renderToStaticMarkup(<ReelStory />);
  const link = markup.match(/<a\b[^>]*href="\/custom-order"[^>]*>/)?.[0] ?? "";
  assert.match(link, /max-sm:mx-auto max-sm:flex max-sm:w-fit/);
});

function renderNavigation(
  session?: Session,
  navigation = (
    <>
      <Header />
      <BottomNav />
    </>
  ),
) {
  const client = new QueryClient();
  client.setQueryData(customerSessionOptions.queryKey, session);
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <AppRouterContext.Provider value={router}>
        {navigation}
      </AppRouterContext.Provider>
    </QueryClientProvider>,
  );
}

test("the tour button keeps its accessible label and hides decorative stars", () => {
  const markup = renderToStaticMarkup(
    <SparkleButton className="tour-button">
      Take the website tour
    </SparkleButton>,
  );
  assert.match(markup, /^<button type="button"/);
  assert.match(
    markup,
    /aria-hidden="true"[^>]*>(?:<span data-button-star="true"><\/span>){3}<\/span>/,
  );
  assert.match(markup, /Take the website tour<\/button>$/);
});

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

test("the bottom navbar shows Reels only for guests", () => {
  assert.match(renderNavigation(null, <BottomNav />), /href="\/reels"/);
  assert.doesNotMatch(
    renderNavigation(signedIn, <BottomNav />),
    /href="\/reels"/,
  );
});

test("the navbar draws the profile ring only around a rendered photo", () => {
  const css = readFileSync(
    new URL("../components/shared/navbar.module.css", import.meta.url),
    "utf8",
  );
  const avatar = css.match(/\.profileAvatar\s*\{([^}]+)\}/)?.[1] ?? "";
  const photo =
    css.match(/\.profileAvatar:has\(img\)\s*\{([^}]+)\}/)?.[1] ?? "";
  assert.doesNotMatch(avatar, /\bborder(?:-radius)?:/);
  assert.match(photo, /border: 2px solid/);
  assert.match(photo, /border-radius: 50%/);
  assert.match(
    css,
    /\.profileAvatar:not\(:has\(img\)\) \.profileArrival\s*\{\s*display: none/,
  );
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

test("mobile menu exposes shopping and help links for everyone and account actions by session", () => {
  const menu = <SidebarNavigation close={() => {}} />;
  for (const session of [null, signedIn, undefined]) {
    const html = renderNavigation(session, menu);
    for (const href of [
      "/",
      "/products",
      "/reels",
      "/custom-order",
      "/bag",
      "/complaint",
      "/terms-and-policy",
    ]) {
      assert.ok(html.includes(`href="${href}"`), href);
    }
    assert.equal(html.includes("Sign out"), !!session);
    assert.equal(html.includes('href="/profile"'), !!session);
    assert.equal(html.includes('href="/profile#notifications"'), !!session);
    assert.equal(html.includes('href="/orders"'), !!session);
    assert.equal(html.includes('href="/wishlist"'), !!session);
    assert.doesNotMatch(html, /href="\/signup"/);
    assert.equal(html.includes('href="/login"'), session === null);
    if (session === null) assert.match(html, /<\/nav><a[^>]+>Sign in<\/a>$/);
  }
});
