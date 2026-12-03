import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import ReelsSection from "@/components/reels/ReelsSection";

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
