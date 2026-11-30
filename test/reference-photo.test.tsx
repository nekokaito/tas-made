import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { ReferencePhoto } from "../components/share/reference-photo";

test("reference previews use separate full-size access without preloading originals", () => {
  for (const src of [
    "/api/custom-orders/request-id/reference",
    "/api/cms/reference/request-id",
  ]) {
    const markup = renderToStaticMarkup(
      <ReferencePhoto
        src={src}
        alt="Reference photo"
        className="h-80 w-full"
        fullSizeSrc={`${src}?size=original`}
      />,
    );
    assert.ok(markup.includes(`href="${src}?size=original"`));
    assert.ok(markup.includes(`src="${src}"`));
    assert.match(markup, /target="_blank"/);
    assert.match(markup, /rel="noopener noreferrer"/);
    assert.match(markup, /aria-label="Reference photo — open full-size image"/);
    assert.match(markup, /object-contain/);
    assert.doesNotMatch(markup, /_next\/image|object-cover/);
  }
});
