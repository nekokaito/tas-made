import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { readProductDraft } from "../lib/cms/product-draft";
import { CmsForm } from "../components/cms/forms";
import { commitProductTags } from "../lib/cms/product-tags";
import { productImageError } from "../lib/cms/product-image";

test("product drafts preserve partial raw fields, unchecked options and the selected image", () => {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    name: "Half a name",
    category_id: "category",
    description: "First line\nstill typing",
    price: "",
    stock: "",
    tags: "cat",
    tag_input: "unfinished",
  }))
    form.set(key, value);
  form.set("bestseller", "on");
  const photo = new File(["image"], "draft.webp", { type: "image/webp" });
  form.set("image", photo);
  const draft = readProductDraft(form, null);
  assert.equal(draft.values.price, "");
  assert.equal(draft.values.stock, "");
  assert.equal(draft.values.tags, "cat");
  assert.equal(draft.values.tag_input, "unfinished");
  assert.equal(draft.values.bestseller, true);
  assert.equal(draft.values.is_active, false);
  assert.equal(draft.file.name, "draft.webp");
  form.delete("image");
  assert.equal(readProductDraft(form, draft.file).file, draft.file);

  const cache = new QueryClient();
  cache.setQueryData(
    ["cms", "category-options"],
    [{ id: "category", name: "Plushies" }],
  );
  const render = (restoredDraft = draft) =>
    renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: cache },
        createElement(CmsForm, {
          section: "products",
          row: null,
          busy: false,
          error: "",
          draft: restoredDraft,
          onDraftChange: () => {},
          onSubmit: () => {},
          onCancel: () => {},
        }),
      ),
    );
  try {
    // Separate renders model the form being unmounted on close and recreated.
    render();
    const reopened = render();
    assert.match(reopened, /value="Half a name"/);
    assert.match(reopened, /First line\nstill typing/);
    assert.match(reopened, /aria-label="Remove tag cat"/);
    assert.match(reopened, /name="tag_input"[^>]*value="unfinished"/);
    assert.match(reopened, /value="category" selected=""/);
    assert.match(reopened, /Selected image: draft\.webp/);
    const imageInput = reopened.match(/<input[^>]*name="image"[^>]*>/)?.[0];
    assert.ok(imageInput);
    assert.doesNotMatch(imageInput, /required/);
    assert.match(imageInput, /aria-label="Replace product image"/);
    assert.match(reopened, /Replace image/);
    const empty = render(null);
    assert.match(empty, /aria-label="Upload product image"/);
    assert.match(empty, /Browse files/);
    assert.match(empty, /Up to 4 MiB/);
    assert.match(empty, /Choose your own 1000 × 1000 crop/);
  } finally {
    cache.clear();
  }
});

test("product image selection accepts one supported image and rejects invalid drops", () => {
  const photo = new File(["image"], "photo.webp", { type: "image/webp" });
  assert.equal(productImageError([photo]), "");
  assert.ok(productImageError([]));
  assert.ok(productImageError([photo, photo]));
  assert.ok(
    productImageError([new File(["text"], "file.txt", { type: "text/plain" })]),
  );
  assert.ok(
    productImageError([new File([], "empty.png", { type: "image/png" })]),
  );
  assert.equal(
    productImageError([
      new File([new Uint8Array(4 * 1024 * 1024)], "limit.jpg", {
        type: "image/jpeg",
      }),
    ]),
    "",
  );
  assert.ok(
    productImageError([
      new File([new Uint8Array(4 * 1024 * 1024 + 1)], "large.jpg", {
        type: "image/jpeg",
      }),
    ]),
  );
});

test("tag entry accepts whitespace and commas, deduplicates, and preserves invalid input", () => {
  assert.deepEqual(
    commitProductTags(["Crochet"], " crochet cat  gift,soft\n"),
    {
      tags: ["Crochet", "cat", "gift", "soft"],
      input: "",
      error: "",
    },
  );
  assert.deepEqual(commitProductTags(["two words"], " "), {
    tags: ["two words"],
    input: "",
    error: "",
  });
  const tooLong = "a".repeat(41);
  const invalid = commitProductTags(["cat"], tooLong);
  assert.deepEqual(invalid.tags, ["cat"]);
  assert.equal(invalid.input, tooLong);
  assert.ok(invalid.error);
  const full = Array.from({ length: 20 }, (_, index) => `tag${index}`);
  assert.equal(commitProductTags(full, "extra").tags.length, 20);
  assert.ok(commitProductTags(full, "extra").error);
  assert.equal(commitProductTags(full, "TAG0").error, "");
  assert.equal(
    commitProductTags(
      full.filter((tag) => tag !== "tag0"),
      "extra",
    ).error,
    "",
  );
});
