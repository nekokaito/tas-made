import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CustomRequestDetail from "@/components/custom-order/CustomRequestDetail";
import RequestContact from "@/components/custom-order/RequestContact";
import type { CustomOrder } from "@/lib/custom-orders";

const rejectedRequest: CustomOrder = {
  id: "request-3",
  product_code: "TAS-CS003",
  title: "A lavender bear",
  description: "A small crochet bear with a bow.",
  created_at: "2026-12-01T20:00:00Z",
  admin_note: "We cannot source the yarn for this design.",
  status: "rejected",
  hasImage: true,
  is_product_request: false,
  reference_product_id: null,
  quoted_price: null,
  accepted_at: null,
};

test("the request letter includes the author's avatar, request details, and reply", () => {
  const cache = new QueryClient();
  cache.setQueryData(["customer", "session"], {
    customer: { id: "customer-1", name: "Nadia", image_url: "/pookie.png" },
  });
  const markup = renderToStaticMarkup(
    <QueryClientProvider client={cache}>
      <CustomRequestDetail
        selected={rejectedRequest}
        standalone
        products={[]}
        saving={false}
        onBack={() => {}}
        reviewProposal={async () => {}}
      />
    </QueryClientProvider>,
  );
  assert.match(markup, /<h1 id="detail-title"[^>]*>A lavender bear<\/h1>/);
  assert.match(markup, />Rejected<\/span>/);
  assert.match(
    markup,
    /<time dateTime="2026-12-01T20:00:00Z">2 December 2026<\/time>/,
  );
  assert.match(markup, /<h2>Idea<\/h2>/);
  assert.match(markup, /<button[^>]*aria-label="Request author"/);
  assert.match(markup, /src="\/pookie.png"/);
  assert.doesNotMatch(markup, /Nadia/);
  assert.match(
    markup,
    /href="\/api\/custom-orders\/request-3\/reference\?size=original"/,
  );
  assert.match(markup, /<figcaption>Reference photo<\/figcaption>/);
  assert.ok(markup.includes(rejectedRequest.description));
  assert.ok(markup.includes(rejectedRequest.admin_note!));
});

test("only accepted requests offer Instagram and Facebook chat for changes or cancellation", () => {
  const markup = renderToStaticMarkup(<RequestContact status="accepted" />);
  assert.match(markup, /change or cancel this request/);
  assert.match(markup, /Instagram chat/);
  assert.match(markup, /Facebook chat/);
  assert.equal((markup.match(/target="_blank"/g) ?? []).length, 2);
  assert.equal((markup.match(/rel="noopener noreferrer"/g) ?? []).length, 2);
  assert.doesNotMatch(markup, /undefined|null/);
  for (const status of [
    "pending",
    "quoted",
    "ordered",
    "rejected",
    "declined",
  ] as const) {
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
