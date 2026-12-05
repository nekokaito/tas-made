import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import CmsGuide from "@/components/cms/CmsGuide";
import { guideQuestions } from "@/components/cms/guide-data";
import { searchGuide } from "@/components/cms/guide-search";

test("the guide links every core walkthrough to its CMS section and illustrates the task", () => {
  const markup = renderToStaticMarkup(<CmsGuide />);

  assert.match(markup, /<h1[^>]*>.*Guide Section.*<\/h1>/);
  for (const section of [
    "orders",
    "payments",
    "users",
    "custom-orders",
    "products",
    "notifications",
  ]) {
    assert.ok(markup.includes(`href="/cms/${section}"`));
  }
  assert.equal((markup.match(/<ol /g) ?? []).length, 6);
  assert.equal((markup.match(/>Example\.<\/strong>/g) ?? []).length, 6);
  assert.doesNotMatch(markup, /<details[^>]+\bopen=""/);
  assert.match(
    markup,
    /Match the receiving number, sender number, transaction ID, reference, and full amount/,
  );
  assert.match(markup, /The customer must accept the quote/);
});

test("common questions lead to the right CMS section and surface an actionable step", () => {
  const expected = [
    ["orders", /Mark delivered/],
    ["payments", /Choose Verify payment/],
    ["users", /Choose Unblock/],
    ["custom-orders", /Choose Issue quote/],
    ["products", /hide a product/],
    ["notifications", /Select the bell/],
  ] as const;
  guideQuestions.forEach((question, i) => {
    const [match] = searchGuide(question);
    const [section, answer] = expected[i];
    assert.equal(match?.section, section, question);
    assert.match(
      `${match.answer?.action} ${match.answer?.description}`,
      answer,
      question,
    );
  });
});

test("the guide understands alternative wording and distinguishes related destinations", () => {
  const questions = {
    "How do I verfy a paymant?": "payments",
    "Where do I approve a bKash transfer?": "payments",
    "Where do I change my bKash number?": "payment-methods",
    "How do I download an invoice?": "orders",
    "Where can I see page views?": "analytics",
    "Where do I group products?": "categories",
    "Where can I publish an Instagram video?": "reels",
  };
  for (const [question, section] of Object.entries(questions)) {
    assert.equal(searchGuide(question)[0]?.section, section, question);
  }
  assert.match(
    searchGuide("verfy paymant")[0]?.answer?.description ?? "",
    /Choose Verify payment/,
  );
  assert.deepEqual(searchGuide("What is a solar eclipse?"), []);
  assert.deepEqual(searchGuide("Where do I?"), []);
  assert.deepEqual(
    searchGuide("hide a product").map(({ section }) => section),
    ["products"],
  );
});
