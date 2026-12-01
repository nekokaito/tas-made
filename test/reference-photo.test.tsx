import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { ReferencePhoto } from "../components/shared/reference-photo";
import { ReferenceImageViewer } from "../components/cms/reference-image-viewer";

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

test("CMS view loads the original with zoom, fit, retry-ready loading and download controls", () => {
  const markup = renderToStaticMarkup(
    <ReferenceImageViewer requestId="request-id" />,
  );
  assert.match(
    markup,
    /src="\/api\/cms\/reference\/request-id\?size=original"/,
  );
  assert.match(markup, /href="\/api\/cms\/reference\/request-id\?download=1"/);
  assert.match(markup, /download=""/);
  assert.match(markup, /aria-label="Zoom in"/);
  assert.match(markup, /aria-label="Zoom out"/);
  assert.match(markup, / Fit<\/button>/);
  assert.match(markup, /Loading original image/);
  assert.match(markup, /tabindex="0"/);
  assert.doesNotMatch(markup, /size=thumbnail|_next\/image|target="_blank"/);
});
