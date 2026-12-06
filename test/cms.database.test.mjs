import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createDatabase } from "./cms-db.mjs";

let db;
const admin = "00000000-0000-4000-8000-000000000001";
const customer = "00000000-0000-4000-8000-000000000002";
const other = "00000000-0000-4000-8000-000000000003";
let category, product, method;
async function actor(id, sql, values = []) {
  return db.transaction(async (tx) => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [id]);
    return tx.query(sql, values);
  });
}
const adminCall = (sql, values) => actor(admin, sql, values);
async function createOrder({ total = 100, stockDeducted = false } = {}) {
  return (
    await db.query(
      `insert into public.orders(user_id,order_number,customer_name,customer_phone,delivery_address,subtotal,delivery_charge,total_amount,stock_deducted)
    values($1,gen_random_uuid()::text,'Customer','01700000000','Dhaka',$2,0,$2,$3) returning id`,
      [customer, total, stockDeducted],
    )
  ).rows[0].id;
}
async function createPayment(order, transaction, amount = 100) {
  return (
    await db.query(
      `insert into public.payments(order_id,payment_method_id,sender_number,transaction_id,amount)
    values($1,$2,'01700000000',$3,$4) returning id`,
      [order, method, transaction, amount],
    )
  ).rows[0].id;
}
before(async () => {
  db = await createDatabase();
  await db.query(
    "insert into auth.users values($1,'admin@example.invalid'),($2,'customer@example.invalid'),($3,'other@example.invalid')",
    [admin, customer, other],
  );
  await db.query(
    "insert into public.admins(id,name,email) values($1,'Admin','ignored')",
    [admin],
  );
  await db.query(
    "insert into public.users(id,name,email) values($1,'Customer','ignored'),($2,'Other','ignored')",
    [customer, other],
  );
  category = (
    await adminCall(
      "select public.cms_save_category(null,'Plushies','plushies') id",
    )
  ).rows[0].id;
  product = (
    await adminCall("select public.cms_save_product(null,null,$1::jsonb) id", [
      JSON.stringify({
        category_id: category,
        name: "Cat",
        slug: "cat",
        image_url: "https://example.invalid/cat.webp",
        image_public_id: "test-cat",
        description: "Handmade",
        tags: [],
        bestseller: false,
        stock: 10,
        price: 100,
        is_active: true,
      }),
    ])
  ).rows[0].id;
  method = (
    await adminCall(
      "select public.cms_save_payment_method(null,'bkash','Store','01700000001','merchant',true) id",
    )
  ).rows[0].id;
});
after(async () => {
  await db?.close();
});

test("admins can save only their own photo and stale replacements preserve the current image", async () => {
  const save = "select public.cms_save_admin_photo($1,$2,$3) as previous";
  const first = `tasmade/admins/${admin}/00000000-0000-4000-8000-000000000011`;
  const second = `tasmade/admins/${admin}/00000000-0000-4000-8000-000000000012`;
  const url = (id) =>
    `https://res.cloudinary.com/local/image/upload/v123/${id}.png`;

  await assert.rejects(actor(customer, save, [url(first), first, null]), {
    code: "42501",
  });
  await assert.rejects(
    db.transaction(async (tx) => {
      await tx.exec("set local role anon");
      return tx.query(save, [url(first), first, null]);
    }),
    { code: "42501" },
  );
  await assert.rejects(
    adminCall("update public.admins set image_url = $1 where id = $2", [
      url(first),
      admin,
    ]),
    { code: "42501" },
  );
  const otherAccountPath = first.replace(admin, customer);
  await assert.rejects(
    adminCall(save, [url(otherAccountPath), otherAccountPath, null]),
    { code: "23514" },
  );
  await assert.rejects(adminCall(save, [url(second), first, null]), {
    code: "23514",
  });
  assert.equal(
    (await adminCall(save, [url(first), first, null])).rows[0].previous,
    null,
  );
  await assert.rejects(adminCall(save, [url(second), second, null]), {
    code: "40001",
  });
  assert.equal(
    (await adminCall(save, [url(second), second, first])).rows[0].previous,
    first,
  );
  const { rows } = await db.query(
    "select image_url, image_public_id from public.admins where id = $1",
    [admin],
  );
  assert.deepEqual(rows[0], {
    image_url: url(second),
    image_public_id: second,
  });
});

test("admin can save a personal payment method and unknown account types are rejected", async () => {
  const sql =
    "select public.cms_save_payment_method(null,'nagad','Store','01700000002',$1,false) id";
  const saved = await adminCall(sql, ["personal"]);
  const { rows } = await db.query(
    "select account_type from public.payment_methods where id=$1",
    [saved.rows[0].id],
  );
  assert.deepEqual(rows, [{ account_type: "personal" }]);
  await assert.rejects(adminCall(sql, ["unknown"]), { code: "23514" });
});

test("existing product edit flow toggles active state and preserves product data", async () => {
  const original = (
    await db.query(
      "select *,updated_at::text expected from public.products where id=$1",
      [product],
    )
  ).rows[0];
  const data = (active) => JSON.stringify({ ...original, is_active: active });
  await assert.rejects(
    actor(customer, "select public.cms_save_product($1,$2,$3::jsonb)", [
      product,
      original.expected,
      data(false),
    ]),
    { code: "42501" },
  );
  await assert.rejects(
    db.transaction(async (tx) => {
      await tx.exec("set local role anon");
      await tx.query("select public.cms_save_product($1,$2,$3::jsonb)", [
        product,
        original.expected,
        data(false),
      ]);
    }),
    { code: "42501" },
  );
  await assert.rejects(
    adminCall("select public.cms_save_product($1,$2,$3::jsonb)", [
      product,
      "2000-01-01T00:00:00Z",
      data(false),
    ]),
    { code: "40001" },
  );
  await adminCall("select public.cms_save_product($1,$2,$3::jsonb)", [
    product,
    original.expected,
    data(false),
  ]);
  const disabled = (
    await db.query(
      "select *,updated_at::text expected from public.products where id=$1",
      [product],
    )
  ).rows[0];
  assert.equal(disabled.is_active, false);
  for (const key of [
    "id",
    "product_code",
    "image_public_id",
    "name",
    "price",
    "stock",
  ])
    assert.equal(disabled[key], original[key]);
  const visible = await db.transaction(async (tx) => {
    await tx.exec("set local role anon");
    return tx.query("select id from public.products where id=$1", [product]);
  });
  assert.equal(visible.rows.length, 0);
  await adminCall("select public.cms_save_product($1,$2,$3::jsonb)", [
    product,
    disabled.expected,
    data(true),
  ]);
  assert.equal(
    (
      await db.query("select is_active from public.products where id=$1", [
        product,
      ])
    ).rows[0].is_active,
    true,
  );
});

test("migration enables RLS on all 19 application tables", async () => {
  const { rows } = await db.query(
    "select relname,relrowsecurity from pg_class where relnamespace='public'::regnamespace and relkind='r'",
  );
  assert.equal(rows.length, 19);
  assert.ok(rows.every((row) => row.relrowsecurity));
});
test("anonymous and customer identities cannot execute admin operations", async () => {
  await assert.rejects(
    db.transaction(async (tx) => {
      await tx.exec("set local role anon");
      await tx.query(
        "select public.cms_dashboard(now()-interval '1 day',now())",
      );
    }),
    { code: "42501" },
  );
  await assert.rejects(
    actor(customer, "select public.cms_save_category(null,'Bad','bad')"),
    { code: "42501" },
  );
  await assert.rejects(
    actor(
      customer,
      "insert into public.admins(id,name,email) values($1,'Bad','bad')",
      [customer],
    ),
    { code: "42501" },
  );
});
test("customers cannot enumerate private records or write their blocked state", async () => {
  assert.equal(
    (await actor(customer, "select * from public.users")).rows.length,
    1,
  );
  assert.equal(
    (await actor(customer, "select * from public.admins")).rows.length,
    0,
  );
  await assert.rejects(
    actor(customer, "update public.users set is_blocked=false"),
    { code: "42501" },
  );
});
test("an identity cannot be provisioned as both account types", async () => {
  await assert.rejects(
    db.query(
      "insert into public.admins(id,name,email) values($1,'Bad','ignored')",
      [customer],
    ),
    { code: "23514" },
  );
  await assert.rejects(
    db.query(
      "insert into public.users(id,name,email) values($1,'Bad','ignored')",
      [admin],
    ),
    { code: "23514" },
  );
});
test("profile email comes from auth and remains synchronized", async () => {
  assert.equal(
    (await db.query("select email from public.admins where id=$1", [admin]))
      .rows[0].email,
    "admin@example.invalid",
  );
  await db.query(
    "update auth.users set email='updated@example.invalid' where id=$1",
    [other],
  );
  assert.equal(
    (await db.query("select email from public.users where id=$1", [other]))
      .rows[0].email,
    "updated@example.invalid",
  );
});
test("customer blocking requires reason and affects existing sessions", async () => {
  await assert.rejects(
    adminCall("select public.cms_block_customer($1,true,'')", [customer]),
    { code: "23514" },
  );
  await adminCall(
    "select public.cms_block_customer($1,true,'Repeated abuse')",
    [customer],
  );
  assert.equal(
    (await actor(customer, "select private.is_customer() active")).rows[0]
      .active,
    false,
  );
  assert.equal(
    (await actor(customer, "select * from public.users")).rows.length,
    0,
  );
  assert.equal(
    (await actor(customer, "select * from public.products")).rows.length,
    1,
    "Public browsing remains available",
  );
  await adminCall("select public.cms_block_customer($1,false,'')", [customer]);
  assert.equal(
    (await actor(customer, "select private.is_customer() active")).rows[0]
      .active,
    true,
  );
});
test("product text limits apply to database writes", async () => {
  const original = (
    await db.query("select name,description from public.products where id=$1", [
      product,
    ])
  ).rows[0];
  await db.query(
    "update public.products set name=$2,description=$3 where id=$1",
    [
      product,
      "Handcrafted pink crochet cat",
      "Soft cotton yarn with embroidered details and a handwoven scarf. "
        .repeat(2)
        .slice(0, 124),
    ],
  );
  await assert.rejects(
    db.query("update public.products set name=$2 where id=$1", [
      product,
      "Handcrafted pink crochet cats",
    ]),
    { code: "23514" },
  );
  await assert.rejects(
    db.query("update public.products set description=$2 where id=$1", [
      product,
      "Soft cotton yarn with embroidered details and a handwoven scarf. "
        .repeat(2)
        .slice(0, 125),
    ]),
    { code: "23514" },
  );
  await db.query(
    "update public.products set name=$2,description=$3 where id=$1",
    [product, original.name, original.description],
  );
});

test("database generates unique immutable product codes without replacing UUIDs", async () => {
  const initial = (
    await db.query("select id,product_code from public.products where id=$1", [
      product,
    ])
  ).rows[0];
  assert.equal(initial.id, product);
  assert.equal(initial.product_code, "TAS-PR001");
  const insert = () =>
    db.query(
      `insert into public.products(category_id,created_by,name,slug,image_url,image_public_id,price)
    values($1,$2,'Code test',gen_random_uuid()::text,'https://example.invalid/code.webp','code-test',100)
    returning id,product_code`,
      [category, admin],
    );
  const first = (await insert()).rows[0];
  const second = (await insert()).rows[0];
  assert.match(first.product_code, /^TAS-PR[0-9]{3,}$/);
  assert.equal(
    Number(second.product_code.slice(6)),
    Number(first.product_code.slice(6)) + 1,
  );
  await assert.rejects(
    db.query(
      "update public.products set product_code='TAS-PR999' where id=$1",
      [product],
    ),
    { code: "23514" },
  );
  await assert.rejects(
    db.query(
      `insert into public.products(category_id,created_by,name,slug,image_url,image_public_id,price,product_code)
    values($1,$2,'Duplicate',gen_random_uuid()::text,'https://example.invalid/code.webp','code-test',100,$3)`,
      [category, admin, initial.product_code],
    ),
    { code: "23505" },
  );
  await assert.rejects(actor(customer, "select private.next_product_code()"), {
    code: "42501",
  });
  await db.query("select setval('private.product_code_seq',999,true)");
  const overflow = (await insert()).rows[0];
  assert.equal(overflow.product_code, "TAS-PR1000");
  await db.query("delete from public.products where id=any($1::uuid[])", [
    [first.id, second.id, overflow.id],
  ]);
});

test("product stock and category integrity are enforced", async () => {
  await assert.rejects(
    db.query("update public.products set stock=-1 where id=$1", [product]),
    { code: "23514" },
  );
  await assert.rejects(
    db.query("update public.products set price=-1 where id=$1", [product]),
    { code: "23514" },
  );
  await assert.rejects(
    adminCall("select public.cms_delete_category($1)", [category]),
    { code: "23503" },
  );
  await assert.rejects(actor(customer, "update public.products set price=0"), {
    code: "42501",
  });
});
test("stale product updates fail and existing slugs survive editing", async () => {
  const current = (
    await db.query("select * from public.products where id=$1", [product])
  ).rows[0];
  const data = {
    ...current,
    name: "Updated cat",
    slug: "should-not-change",
    tags: ["Gift"],
  };
  await adminCall("select public.cms_save_product($1,$2,$3::jsonb)", [
    product,
    current.updated_at,
    JSON.stringify(data),
  ]);
  await assert.rejects(
    adminCall("select public.cms_save_product($1,$2,$3::jsonb)", [
      product,
      current.updated_at,
      JSON.stringify(data),
    ]),
    { code: "40001" },
  );
  assert.equal(
    (await db.query("select slug from public.products where id=$1", [product]))
      .rows[0].slug,
    "cat",
  );
});
test("quote issuance is atomic, pending-only, and not customer acceptance", async () => {
  const request = (
    await db.query(
      "insert into public.custom_orders(user_id,title,description) values($1,'Custom cat','Blue cat') returning id",
      [customer],
    )
  ).rows[0].id;
  await assert.rejects(
    actor(customer, "select public.cms_review_request($1,'quoted',1,'')", [
      request,
    ]),
    { code: "42501" },
  );
  await assert.rejects(
    adminCall("select public.cms_review_request($1,'accepted',100,'')", [
      request,
    ]),
    { code: "23514" },
  );
  await adminCall(
    "select public.cms_review_request($1,'quoted',150,'Cotton yarn')",
    [request],
  );
  await assert.rejects(
    adminCall("select public.cms_review_request($1,'quoted',1,'Changed')", [
      request,
    ]),
    { code: "40001" },
  );
  assert.equal(
    (
      await db.query("select status from public.custom_orders where id=$1", [
        request,
      ])
    ).rows[0].status,
    "quoted",
  );
  assert.deepEqual(
    (
      await db.query(
        "select title from public.notifications where custom_order_id=$1 order by title",
        [request],
      )
    ).rows.map((row) => row.title),
    ["Custom request pending", "Your custom quote is ready"],
  );
  await assert.rejects(
    actor(
      customer,
      "update public.custom_orders set quoted_price=1 where id=$1",
      [request],
    ),
    { code: "42501" },
  );
});
test("custom rejection requires reason and sends one notification", async () => {
  const id = (
    await db.query(
      "insert into public.custom_orders(user_id,title,description) values($1,'Request','Details') returning id",
      [customer],
    )
  ).rows[0].id;
  await assert.rejects(
    adminCall("select public.cms_review_request($1,'rejected',null,'')", [id]),
    { code: "23514" },
  );
  await adminCall(
    "select public.cms_review_request($1,'rejected',null,'Cannot make this item')",
    [id],
  );
  assert.deepEqual(
    (
      await db.query(
        "select title from public.notifications where custom_order_id=$1 order by title",
        [id],
      )
    ).rows.map((row) => row.title),
    ["Custom request pending", "Custom request rejected"],
  );
});
test("orders cannot complete without full verified payment", async () => {
  const id = await createOrder();
  await assert.rejects(
    adminCall("select public.cms_set_order_status($1,'completed','')", [id]),
    { code: "23514" },
  );
  const payment = await createPayment(id, "FULLPAY");
  await adminCall("select public.cms_review_payment($1,'verified','')", [
    payment,
  ]);
  assert.equal(
    (await db.query("select status from public.orders where id=$1", [id]))
      .rows[0].status,
    "pending",
  );
  await adminCall("select public.cms_set_order_status($1,'completed','')", [
    id,
  ]);
  await assert.rejects(
    adminCall(
      "select public.cms_set_order_status($1,'not_completed','Reopen')",
      [id],
    ),
    { code: "40001" },
  );
});
test("verification rejects partial amounts and duplicate provider transactions", async () => {
  const id = await createOrder();
  const partial = await createPayment(id, "PARTIAL", 50);
  await assert.rejects(
    adminCall("select public.cms_review_payment($1,'verified','')", [partial]),
    { code: "23514" },
  );
  await adminCall(
    "select public.cms_review_payment($1,'rejected','Incorrect amount')",
    [partial],
  );
  const duplicate = await createPayment(id, " fullpay ");
  await assert.rejects(
    adminCall("select public.cms_review_payment($1,'verified','')", [
      duplicate,
    ]),
    { code: "23505" },
  );
  const retry = await createPayment(id, "CORRECTED");
  await adminCall("select public.cms_review_payment($1,'verified','')", [
    retry,
  ]);
  const second = await createPayment(id, "SECOND");
  await assert.rejects(
    adminCall("select public.cms_review_payment($1,'verified','')", [second]),
    { code: "23505" },
  );
  assert.deepEqual(
    (
      await db.query(
        "select title from public.notifications where payment_id=$1 order by title",
        [retry],
      )
    ).rows.map((row) => row.title),
    ["Payment pending review", "Payment verified"],
  );
  await assert.rejects(
    adminCall("select public.cms_review_payment($1,'verified','')", [retry]),
    { code: "40001" },
  );
});
test("receiving identifiers are immutable and payment snapshots are preserved", async () => {
  await assert.rejects(
    adminCall(
      "select public.cms_save_payment_method($1,'nagad','Store','01700000001','merchant',true)",
      [method],
    ),
    { code: "23514" },
  );
  const id = await createOrder();
  const payment = await createPayment(id, "SNAPSHOT");
  const row = (
    await db.query(
      "select provider,receiver_number from public.payments where id=$1",
      [payment],
    )
  ).rows[0];
  assert.deepEqual(row, { provider: "bkash", receiver_number: "01700000001" });
});
test("order failure requires a reason and releases recorded stock only once", async () => {
  const id = await createOrder({ stockDeducted: true });
  await db.query(
    "insert into public.order_items(order_id,product_id,item_name,quantity,unit_price) values($1,$2,'Historical cat',2,50)",
    [id, product],
  );
  const start = (
    await db.query("select stock from public.products where id=$1", [product])
  ).rows[0].stock;
  await assert.rejects(
    adminCall("select public.cms_set_order_status($1,'not_completed','')", [
      id,
    ]),
    { code: "23514" },
  );
  await adminCall(
    "select public.cms_set_order_status($1,'not_completed','Cannot fulfil')",
    [id],
  );
  await assert.rejects(
    adminCall(
      "select public.cms_set_order_status($1,'not_completed','Again')",
      [id],
    ),
    { code: "40001" },
  );
  assert.equal(
    (await db.query("select stock from public.products where id=$1", [product]))
      .rows[0].stock,
    start + 2,
  );
  assert.deepEqual(
    (
      await db.query(
        "select title from public.notifications where order_id=$1 order by title",
        [id],
      )
    ).rows.map((row) => row.title),
    ["Order not completed", "Order placed"],
  );
  await assert.rejects(
    db.query("delete from public.products where id=$1", [product]),
    { code: "23503" },
  );
});
test("custom cart/order items have quantity one and cannot be repurchased", async () => {
  const request = (
    await db.query(
      "insert into public.custom_orders(user_id,title,description,status,quoted_price) values($1,'Accepted','Details','accepted',100) returning id",
      [customer],
    )
  ).rows[0].id;
  const cart = (
    await db.query(
      "insert into public.carts(user_id) values($1) returning id",
      [customer],
    )
  ).rows[0].id;
  await assert.rejects(
    db.query(
      "insert into public.cart_items(cart_id,custom_order_id,quantity) values($1,$2,2)",
      [cart, request],
    ),
    { code: "23514" },
  );
  const order = await createOrder();
  await db.query(
    "insert into public.order_items(order_id,custom_order_id,item_name,quantity,unit_price) values($1,$2,'Custom item',1,100)",
    [order, request],
  );
  await assert.rejects(
    db.query(
      "insert into public.order_items(order_id,custom_order_id,item_name,quantity,unit_price) values($1,$2,'Custom item',1,100)",
      [order, request],
    ),
    { code: "23505" },
  );
});
test("analytics distinguish views from sessions and deny customer access", async () => {
  await db.exec(
    "insert into public.visitors(session_id,page_path) values('one','/'),('one','/products'),('two','/')",
  );
  const stats = (
    await adminCall(
      "select public.cms_dashboard(now()-interval '1 day',now()+interval '1 day') metrics",
    )
  ).rows[0].metrics;
  assert.equal(stats.page_views, 3);
  assert.equal(stats.sessions, 2);
  assert.equal(
    (await actor(customer, "select * from public.visitors")).rows.length,
    0,
  );
  await assert.rejects(
    actor(
      customer,
      "select public.cms_dashboard(now()-interval '1 day',now())",
    ),
    { code: "42501" },
  );
});

test("verified payment filters do not confuse payment and order status", async () => {
  const paid = (await adminCall("select * from public.cms_filter_orders(true)"))
    .rows;
  const unpaid = (
    await adminCall("select * from public.cms_filter_orders(false)")
  ).rows;
  assert.ok(paid.some((row) => row.status === "pending"));
  assert.ok(paid.some((row) => row.status === "completed"));
  assert.ok(unpaid.length > 0);
  assert.ok(
    paid.every((row) => !unpaid.some((otherRow) => otherRow.id === row.id)),
  );
  await assert.rejects(
    actor(customer, "select * from public.cms_filter_orders(true)"),
    { code: "42501" },
  );
});

test("terminal rejection reasons cannot be null even in trusted imports", async () => {
  const order = await createOrder();
  await assert.rejects(
    db.query(
      "update public.orders set status='not_completed',status_reason=null where id=$1",
      [order],
    ),
    { code: "23514" },
  );
  const payment = await createPayment(order, "NULLREASON");
  await assert.rejects(
    db.query(
      "update public.payments set status='rejected',rejection_reason=null where id=$1",
      [payment],
    ),
    { code: "23514" },
  );
});
test("database rejects spam complaints and product edits", async () => {
  for (const message of [
    "aaaaaaaaaaaa",
    "abcabcabcabc",
    "Stop stop stop stop",
    "QWERTY",
    "That was ＦＵＣＫ",
    "১২ বোকাচোদা রোড",
  ]) {
    await assert.rejects(
      db.query("insert into public.customer_complaints(message) values ($1)", [
        message,
      ]),
      {
        code: "23514",
        message: /repeated text|keyboard spam|inappropriate language/,
      },
    );
  }
  await assert.rejects(
    db.query("update public.products set tags = array['shit'] where id=$1", [
      product,
    ]),
    { code: "23514", message: /inappropriate language/ },
  );
});
