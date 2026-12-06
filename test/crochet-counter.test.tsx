import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import CrochetCounter from "@/components/home/CrochetCounter";

test("the story precedes the counter in homepage reading order", () => {
  const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(page, /<StorefrontStory \/>\s*<CrochetCounter \/>/);
});

test("the story paragraph opts into Loubag", () => {
  const styles = readFileSync(
    new URL("../components/home/home.module.css", import.meta.url),
    "utf8",
  );
  assert.match(styles, /\.storyText\s*\{[^}]*--font-paragraph:\s*var\(--font-loubag\)/);
});

test("the homepage leaves space below the counter before the footer", () => {
  const styles = readFileSync(
    new URL("../components/home/home.module.css", import.meta.url),
    "utf8",
  );
  const homeRules = Array.from(styles.matchAll(/\.home\s*\{([^}]+)\}/g));

  assert.match(homeRules[0][1], /padding-bottom: 56px;/);
  assert.match(homeRules.at(-1)?.[1] ?? "", /padding-bottom: 32px;/);
});

test("the crochet counter offers both shop routes and keyboard-operable shopkeepers and bell before hydration", () => {
  const html = renderToStaticMarkup(<CrochetCounter />);
  for (const [href, label] of [
    ["/products", "Explore Products"],
    ["/custom-order", "Request Custom Order"],
  ]) {
    assert.match(
      html,
      new RegExp(`<a[^>]+href="${href}"[^>]*>.*?${label}.*?</a>`),
    );
  }
  for (const id of ["boy", "girl"]) {
    assert.match(
      html,
      new RegExp(`<button[^>]+aria-controls="greeting-${id}"`),
    );
    assert.ok(html.includes(`id="greeting-${id}"`));
  }
  assert.match(html, /<button[^>]+aria-label="Ring the service bell"/);
});
test("shelf artwork renders inline and counter actions carry the navbar icons", () => {
  const html = renderToStaticMarkup(<CrochetCounter />);
  assert.match(html, /<g data-shelf-bag=""/);
  assert.doesNotMatch(html, /<image\b/);
  assert.match(html, /lucide-package-search/);
  assert.match(html, /lucide-scissors/);
});
