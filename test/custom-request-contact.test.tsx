import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { RequestContact } from "../app/custom-order/request-contact";

test("active requests offer Instagram and Facebook chat when cancellation is unavailable", () => {
  for (const status of ["pending", "quoted", "accepted", "ordered"] as const) {
    const markup = renderToStaticMarkup(<RequestContact status={status} />);
    assert.match(markup, /change or cancel this request/);
    assert.match(markup, /Instagram chat/);
    assert.match(markup, /Facebook chat/);
    assert.equal((markup.match(/target="_blank"/g) ?? []).length, 2);
    assert.equal((markup.match(/rel="noopener noreferrer"/g) ?? []).length, 2);
    assert.doesNotMatch(markup, /undefined|null/);
  }
  for (const status of ["rejected", "declined"] as const) {
    assert.equal(renderToStaticMarkup(<RequestContact status={status} />), "");
  }
});

test("chat links use configured destinations or the existing Tasmade accounts", () => {
  const instagram = process.env.NEXT_PUBLIC_INSTAGRAM_USER_ID;
  const facebook = process.env.NEXT_PUBLIC_FACEBOOK_USER_ID;
  try {
    process.env.NEXT_PUBLIC_INSTAGRAM_USER_ID = "instagram-test";
    process.env.NEXT_PUBLIC_FACEBOOK_USER_ID = "facebook-test";
    const configured = renderToStaticMarkup(
      <RequestContact status="accepted" />,
    );
    assert.match(
      configured,
      /href="https:\/\/www.instagram.com\/direct\/t\/instagram-test"/,
    );
    assert.match(
      configured,
      /href="https:\/\/www.messenger.com\/t\/facebook-test"/,
    );
    delete process.env.NEXT_PUBLIC_INSTAGRAM_USER_ID;
    delete process.env.NEXT_PUBLIC_FACEBOOK_USER_ID;
    const fallback = renderToStaticMarkup(<RequestContact status="accepted" />);
    assert.match(fallback, /href="https:\/\/ig.me\/m\/tas.made"/);
    assert.match(
      fallback,
      /href="https:\/\/www.messenger.com\/t\/61577835062584"/,
    );
  } finally {
    if (instagram === undefined)
      delete process.env.NEXT_PUBLIC_INSTAGRAM_USER_ID;
    else process.env.NEXT_PUBLIC_INSTAGRAM_USER_ID = instagram;
    if (facebook === undefined) delete process.env.NEXT_PUBLIC_FACEBOOK_USER_ID;
    else process.env.NEXT_PUBLIC_FACEBOOK_USER_ID = facebook;
  }
});
