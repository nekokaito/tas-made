import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ReelsLoading from "@/app/reels/loading";
import CmsReelForm from "@/components/reels/CmsReelForm";
import ReelsSection from "@/components/reels/ReelsSection";
import CircleFadingPlay from "@/components/ui/CircleFadingPlay";

test("Reels navigation shows a framed skeleton with a screen-reader status", () => {
  const markup = renderToStaticMarkup(<ReelsLoading />);
  assert.match(markup, /class="sr-only" role="status">Loading reels/);
  assert.match(markup, /motion-safe:animate-pulse/);
  assert.match(markup, /crochet-pink-bloom/);
  assert.match(markup, /crochet-pink-cluster/);
  assert.doesNotMatch(markup, /<iframe|<button|<svg/);
});

test("the Reels icon renders with its segmented ring and accepts navbar styling", () => {
  const markup = renderToStaticMarkup(
    <CircleFadingPlay className="reels-icon" aria-hidden="true" />,
  );
  assert.match(markup, /lucide-circle-fading-play reels-icon/);
  assert.match(markup, /aria-hidden="true"/);
  assert.equal(markup.match(/<path /g)?.length, 6);
});

test("renders a video-only feed with a loading skeleton for only the active reel", () => {
  const reels = Array.from({ length: 5 }, (_, index) => ({
    id: String(index),
    instagram_url: `https://www.instagram.com/reel/Cat${index}/`,
  }));
  const markup = renderToStaticMarkup(<ReelsSection reels={reels} />);
  assert.equal(markup.match(/Loading Instagram reel/g)?.length, 1);
  assert.ok(!markup.includes("<iframe"));
  assert.ok(!markup.includes("<a "));
  assert.ok(!markup.includes("1 / 5"));
  assert.ok(!markup.includes("Watch on Instagram"));
  assert.ok(markup.includes('aria-label="Next reel"'));
  assert.match(markup, /<img [^>]*alt=""[^>]*crochet-pink-bloom/);
  assert.match(markup, /<img [^>]*alt=""[^>]*crochet-pink-cluster/);
  assert.match(markup, /<img [^>]*alt=""[^>]*crochet-lavender-stems/);
});

test("empty and error states offer a way forward without loading embeds", () => {
  const empty = renderToStaticMarkup(<ReelsSection reels={[]} />);
  const error = renderToStaticMarkup(<ReelsSection reels={null} />);
  assert.ok(empty.includes("No reels have been published yet."));
  assert.ok(error.includes('role="alert"'));
  assert.ok(error.includes("Try again"));
  assert.ok(!(empty + error).includes("<iframe"));
  assert.ok(!(empty + error).includes("crochet-lavender-stems"));
});

test("a single reel can be reloaded without leaving the storefront", () => {
  const markup = renderToStaticMarkup(
    <ReelsSection
      reels={[{ id: "cat", instagram_url: "https://www.instagram.com/reel/Cat/" }]}
    />,
  );
  assert.match(markup, /<button[^>]+aria-label="Reload reel"/);
  assert.doesNotMatch(markup, /aria-label="(?:Next|Previous) reel"/);
});

test("the CMS add form has no manual reel order", () => {
  const markup = renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <CmsReelForm reel={null} products={[]} onSaved={() => {}} />
    </QueryClientProvider>,
  );
  assert.match(markup, /Instagram Reel URL/);
  assert.doesNotMatch(markup, /Display order|display_order/);
});
