import { beforeEach, expect, mock, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CustomOrderSection from "../components/custom-order/CustomOrderSection";
import CustomRequestList from "../components/custom-order/CustomRequestList";
import NotebookOpening from "../components/custom-order/NotebookOpening";

mock.module("server-only", () => ({}));
let rows,
  ranges,
  search,
  databaseError,
  selections,
  customerError,
  referenceProduct,
  productError;
const customer = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Requesting customer",
  email: "customer@example.com",
  phone: "01700000000",
  image_url: "https://res.cloudinary.com/shop/image/upload/profile.webp",
};
const client = {
  from(table) {
    expect(["custom_orders", "users", "products"]).toContain(table);
    let start, end;
    let kind;
    const query = {
      select: (columns) => {
        selections.push({ table, columns });
        return query;
      },
      eq: () => query,
      maybeSingle: async () => ({
        data: table === "products" ? referenceProduct : rows[0],
        error: table === "products" ? productError : null,
      }),
      single: async () => ({
        data: table === "users" ? customer : rows[0],
        error: table === "users" ? customerError : null,
      }),
      order: () => query,
      filter: (column, operator, value) => {
        expect([column, operator]).toEqual(["is_product_request", "eq"]);
        kind = value;
        return query;
      },
      or: (value) => {
        search = value;
        return query;
      },
      range: (from, to) => {
        start = from;
        end = to;
        ranges.push([from, to]);
        return query;
      },
      then: (resolve, reject) => {
        const filtered = kind === undefined
          ? rows
          : rows.filter((row) => row.is_product_request === kind);
        return Promise.resolve({
          data: filtered.slice(start, end + 1),
          count: filtered.length,
          error:
            databaseError && start > 0
              ? { code: "40001", message: "Local failure" }
              : null,
        }).then(resolve, reject);
      },
    };
    return query;
  },
};
mock.module("../lib/cms/auth", () => ({
  requireAdmin: async () => ({ supabase: client, admin: {} }),
  sameOrigin: () => true,
}));
const { getCms } = await import("../lib/cms/service");
beforeEach(() => {
  rows = Array.from({ length: 501 }, (_, index) => ({
    id: String(index),
    product_code: `TAS-CS${index + 1}`,
    reference_image_url: "private",
    customer,
  }));
  ranges = [];
  search = "";
  databaseError = false;
  selections = [];
  customerError = null;
  referenceProduct = {
    id: "00000000-0000-4000-8000-000000000003",
    product_code: "TAS-PR004",
    name: "Crochet bunny",
    image_url: "/bunny.png",
  };
  productError = null;
});

test("CMS custom requests return every database batch and allow product ID search", async () => {
  const result = await getCms(
    new Request("http://localhost/api/cms/custom-orders?q=TAS-CS001"),
    ["custom-orders"],
  );
  expect(result.rows.length).toBe(501);
  expect(result.total).toBe(501);
  expect(result.rows.at(-1).id).toBe("500");
  expect(result.rows.every((row) => row.reference_image_url === null)).toBe(
    true,
  );
  expect(ranges).toEqual([
    [0, 499],
    [500, 999],
  ]);
  expect(search).toContain("product_code.ilike.%TAS-CS001%");
  expect(selections[0].columns).toBe(
    "*,customer:users!custom_orders_user_id_fkey(id,name,email,phone,image_url),reference_product:products!custom_orders_reference_product_id_fkey(product_code,name,image_url)",
  );
  expect(result.rows[0].customer).toEqual(customer);
});

test("request details include the requesting customer's identity and profile image", async () => {
  const id = "00000000-0000-4000-8000-000000000002";
  rows = [
    {
      id,
      user_id: customer.id,
      reference_product_id: null,
      reference_image_url: "private",
    },
  ];
  const result = await getCms(
    new Request(`http://localhost/api/cms/custom-orders/${id}`),
    ["custom-orders", id],
  );
  expect(result.related.customer).toEqual(customer);
  expect(result.record.reference_image_url).toBeNull();
  expect(selections).toContainEqual({
    table: "users",
    columns: "id,name,email,phone,image_url",
  });
  customerError = { code: "40001", message: "Customer lookup failed" };
  await expect(
    getCms(new Request("http://localhost"), ["custom-orders", id]),
  ).rejects.toMatchObject({ status: 409 });
});

test("CMS can show product requests separately from custom ideas", async () => {
  rows = [
    { id: "product", is_product_request: true },
    { id: "custom", is_product_request: false },
  ];
  for (const kind of ["product", "custom"]) {
    const result = await getCms(
      new Request(`http://localhost/api/cms/custom-orders?kind=${kind}`),
      ["custom-orders"],
    );
    expect(result.rows.map((row) => row.id)).toEqual([kind]);
  }
});

test("the original catalog product ID can find remake requests in the CMS", async () => {
  await getCms(
    new Request("http://localhost/api/cms/custom-orders?q=tas-pr004"),
    ["custom-orders"],
  );
  expect(selections).toContainEqual({ table: "products", columns: "id" });
  expect(search).toContain(
    `and(is_product_request.eq.true,reference_product_id.eq.${referenceProduct.id})`,
  );
});

test("the product request list shows the original catalog code and image", () => {
  const request = {
    id: "request-1",
    product_code: "TAS-CS001",
    reference_product_id: referenceProduct.id,
    title: referenceProduct.name,
    description: "Please make another of this product.",
    hasImage: false,
    is_product_request: true,
    created_at: "2026-12-03T00:00:00Z",
    status: "pending",
  };
  const markup = renderToStaticMarkup(createElement(CustomRequestList, {
    orders: [request],
    referenceProducts: [{
      id: referenceProduct.id, productCode: referenceProduct.product_code,
      name: referenceProduct.name, image: referenceProduct.image_url,
    }],
    onSelect: () => {},
    isProductRequestList: true,
  }));
  expect(markup).toContain("TAS-PR004");
  expect(markup).toContain("bunny.png");
  expect(markup).not.toContain("TAS-CS001");
});

test("a failed later batch fails the complete list instead of hiding older requests", async () => {
  databaseError = true;
  await expect(
    getCms(new Request("http://localhost/api/cms/custom-orders"), [
      "custom-orders",
    ]),
  ).rejects.toMatchObject({ status: 409 });
});

test("the storefront notebook shows request details and a create action", () => {
  const request = {
    id: "request-1",
    product_code: "TAS-CS001",
    title: "Crochet bunny",
    description: "A blue bunny with a bow",
    status: "accepted",
    created_at: "2026-12-01T20:00:00Z",
    hasImage: true,
  };
  const actions = { onCreate: () => {}, onSelect: () => {} };
  const markup = renderToStaticMarkup(
    createElement(CustomRequestList, {
      ...actions,
      orders: [request],
    }),
  );
  for (const text of [
    'role="list"',
    "Custom requests",
    "New request",
    request.title,
    request.description,
    request.product_code,
    ">Accepted</span>",
    '<time dateTime="2026-12-01T20:00:00Z">2 Dec 2026</time>',
    "/api/custom-orders/request-1/reference?size=thumbnail",
  ]) {
    expect(markup).toContain(text);
  }
  expect(markup).toMatch(
    /<button type="button"[^>]*><svg[^>]*aria-hidden="true"[^>]*>.*?<\/svg> New request<\/button>/,
  );
  expect(markup).not.toContain("data-button-star");
  const emptyMarkup = renderToStaticMarkup(
    createElement(CustomRequestList, { ...actions, orders: [] }),
  );
  expect(emptyMarkup).toMatch(
    /<button[^>]*><span[^>]*aria-hidden="true">(?:<span data-button-star="true"><\/span>){3}<\/span><svg[^>]*>.*?<\/svg> Start a custom order<\/button>/,
  );
  expect(emptyMarkup).not.toContain('role="list"');
});

test("both notebook pages render before hydration and both cover faces are decorative", () => {
  const markup = renderToStaticMarkup(
    createElement(
      NotebookOpening,
      null,
      createElement("h1", null, "Your custom order"),
      createElement("p", null, "Your requests"),
    ),
  );
  expect(markup).toContain("<h1>Your custom order</h1>");
  expect(markup).toContain("<p>Your requests</p>");
  expect(markup).toMatch(
    /aria-hidden="true"><div[^>]*><\/div><div[^>]*><\/div>/,
  );
  expect(markup).not.toContain("data-opening");
  expect(markup).not.toContain("style=");
});

test("only the request detail includes a back link above the custom-order content", () => {
  const cache = new QueryClient();
  const renderSection = (props) =>
    renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: cache },
        createElement(CustomOrderSection, props),
      ),
    );
  const notebook = renderSection({ introFontClassName: "intro-font" });
  expect(notebook).toContain("Your custom order");
  expect(notebook).toContain('<p class="intro-font">Tell us what you imagine.');
  expect(notebook).not.toContain("Back to home");
  expect(renderSection({ requestCode: "TAS-CS003" })).toMatch(
    /<a[^>]*href="\/custom-order"[^>]*>.*?All requests<\/a>/,
  );
});

test("custom request details include the linked product picture and propagate lookup failures", async () => {
  const id = "00000000-0000-4000-8000-000000000002";
  rows = [
    {
      id,
      user_id: customer.id,
      reference_product_id: "00000000-0000-4000-8000-000000000003",
    },
  ];
  const result = await getCms(new Request("http://localhost"), [
    "custom-orders",
    id,
  ]);
  expect(result.related.product).toEqual(referenceProduct);
  expect(selections).toContainEqual({
    table: "products",
    columns: "product_code,name,image_url",
  });
  referenceProduct = null;
  expect(
    (await getCms(new Request("http://localhost"), ["custom-orders", id]))
      .related.product,
  ).toBeNull();
  productError = { code: "40001", message: "Product lookup failed" };
  await expect(
    getCms(new Request("http://localhost"), ["custom-orders", id]),
  ).rejects.toMatchObject({ status: 409 });
});
