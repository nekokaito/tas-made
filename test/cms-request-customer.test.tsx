import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { RequestCustomer } from "../components/cms/request-customer";

const customer = {
  name: "Nadia",
  email: "nadia@example.com",
  phone: "01700000000",
  image_url: "https://res.cloudinary.com/shop/image/upload/v1/profile.jpg",
};

test("request customer shows identity and an optimized profile image", () => {
  const markup = renderToStaticMarkup(<RequestCustomer customer={customer} />);
  for (const text of [
    customer.name,
    customer.email,
    customer.phone,
    "q_20/f_auto",
    "Customer profile picture",
  ])
    assert.ok(markup.includes(text));
  assert.doesNotMatch(markup, /Ordered by/);
  const ordered = renderToStaticMarkup(
    <RequestCustomer customer={customer} ordered />,
  );
  assert.match(ordered, /Ordered by: Nadia/);
});

test("missing customer or profile photo has a readable fallback", () => {
  for (const value of [null, undefined, [], "invalid"]) {
    assert.match(
      renderToStaticMarkup(<RequestCustomer customer={value} />),
      /Customer unavailable/,
    );
  }
  const markup = renderToStaticMarkup(
    <RequestCustomer customer={{ name: "Nadia", image_url: null }} />,
  );
  assert.match(markup, /Nadia/);
  assert.match(markup, /No profile picture/);
  assert.doesNotMatch(markup, /<img/);
});
