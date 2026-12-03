import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeReelUrl } from "@/lib/reel-url";

test("canonicalizes shared links without changing case-sensitive shortcodes", () => {
  const expected = "https://www.instagram.com/reel/CaT_12-x/";
  assert.equal(
    normalizeReelUrl(" https://instagram.com/reel/CaT_12-x?igsh=test#link "),
    expected,
  );
  assert.equal(
    normalizeReelUrl("https://WWW.Instagram.com/reel/CaT_12-x/#share"),
    expected,
  );
  assert.equal(normalizeReelUrl(expected), expected);
});

test("normalizes username-prefixed Reel links to the same URL as short links", () => {
  assert.equal(
    normalizeReelUrl(
      "https://www.instagram.com/tas.made/reel/DUbJz7rkjPC/?igsh=example#share",
    ),
    normalizeReelUrl("https://www.instagram.com/reel/DUbJz7rkjPC/"),
  );
  assert.equal(
    normalizeReelUrl("https://www.instagram.com/tas.made/reel/DUbJz7rkjPC/"),
    "https://www.instagram.com/reel/DUbJz7rkjPC/",
  );
});

for (const url of [
  "http://instagram.com/reel/code/",
  "https://instagram.com.evil.test/reel/code/",
  "https://instagram.com@evil.test/reel/code/",
  "https://evil.test@instagram.com/reel/code/",
  "https://instagram.com:443/reel/code/",
  "https://instagram.com/p/code/",
  "https://instagram.com/reels/",
  "https://instagram.com/reel/%2Fcode/",
  "https://instagram.com/reel/../../reel/code",
  "https://instagram.com/../reel/code/",
  "https://instagram.com/tas.made/p/code/",
  "https://instagram.com/tas.made/reel/code/embed/",
  "https://instagram.com/reel/code/embed/",
  "https://instagram.com/reel/code//",
  "https://instagram.com/reel/",
]) {
  test(`rejects ${url}`, () => {
    assert.equal(normalizeReelUrl(url), null);
  });
}
