import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import TermsAndPolicyPage, { metadata } from "@/app/terms-and-policy/page";
import HomeFooter from "@/components/home/home-footer";

test("the storefront footer links to the public terms and policy page", () => {
  const footer = renderToStaticMarkup(<HomeFooter />);
  assert.match(footer, /href="\/terms-and-policy">Terms and Policy<\/a>/);

  const page = renderToStaticMarkup(<TermsAndPolicyPage />);
  assert.equal(metadata.title, "Terms and Policy | Tas Made");
  assert.match(page, /<h1[^>]*>Terms and Policy<\/h1>/);
  assert.match(page, /<a\b(?=[^>]*class="back-button")(?=[^>]*href="\/")/);
  for (const id of ["custom-requests", "payment", "returns", "privacy"]) {
    assert.match(page, new RegExp(`<h2 id="${id}"`));
  }
});
