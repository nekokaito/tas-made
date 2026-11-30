import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { CustomerThumbnail } from "../components/cms/customer-thumbnail";

test("CMS customer thumbnails use small circular images with low-quality Cloudinary delivery", () => {
  const markup = renderToStaticMarkup(
    <CustomerThumbnail imageUrl="https://res.cloudinary.com/demo/image/upload/v1/customer.jpg" />,
  );
  assert.match(
    markup,
    /c_fill,g_auto,w_64,h_64\/q_20\/f_auto\/v1\/customer.jpg/,
  );
  assert.match(markup, /width="32"/);
  assert.match(markup, /height="32"/);
  assert.match(markup, /rounded-full object-cover/);
  assert.match(markup, /loading="lazy"/);
});

test("CMS customer thumbnails show a fallback for missing photos", () => {
  for (const imageUrl of [null, undefined, "", 123]) {
    const markup = renderToStaticMarkup(
      <CustomerThumbnail imageUrl={imageUrl} />,
    );
    assert.doesNotMatch(markup, /<img/);
    assert.match(markup, /No profile picture/);
  }
});
