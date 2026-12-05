import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createDatabase } from "./cms-db.mjs";

test("checkout reserves stock once and sends a full, customer-owned bKash payment to CMS", async () => {
  const db = await createDatabase();
  const [
    admin,
    customer,
    other,
    category,
    product,
    custom,
    receiver,
    inactive,
    order,
    secondOrder,
    submission,
  ] = Array.from({ length: 11 }, randomUUID);
  const delivery = {
    name: "Customer",
    phone: "01700000009",
    email: "checkout@example.invalid",
    address: "10 Example Rd",
    zone: "outside",
    district: "Dhaka",
  };
  const items = [
    { product_id: product, quantity: 2 },
    { custom_order_id: custom, quantity: 1 },
  ];
  const actor = (id, sql, params = []) =>
    db.transaction(async (tx) => {
      await tx.exec(
        id ? "set local role authenticated" : "set local role anon",
      );
      if (id)
        await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [
          id,
        ]);
      return tx.query(sql, params);
    });
  const start = (id, owner, total = 680, bag = items, address = delivery) =>
    actor(owner, "select public.customer_start_checkout($1,$2,$3,$4) as id", [
      id,
      JSON.stringify(address),
      JSON.stringify(bag),
      total,
    ]);
  const status = async (id, owner) =>
    (
      await actor(
        owner,
        "select public.customer_checkout_status($1) as order",
        [id],
      )
    ).rows[0].order;
  const pay = (
    id,
    owner,
    key = submission,
    sender = "01800000000",
    trx = "trx123",
  ) =>
    actor(
      owner,
      "select public.customer_submit_checkout_payment($1,$2,$3,$4) as id",
      [id, key, sender, trx],
    );

  try {
    await db.query(
      "insert into auth.users(id,email) values ($1,'a@example.invalid'),($2,'c@example.invalid'),($3,'o@example.invalid')",
      [admin, customer, other],
    );
    await db.query(
      "insert into public.admins(id,name,email) values ($1,'Admin','')",
      [admin],
    );
    await db.query(
      "insert into public.users(id,name,email) values ($1,'Customer',''),($2,'Other','')",
      [customer, other],
    );
    await db.query(
      "insert into public.categories(id,name,slug) values ($1,'Crochet','crochet')",
      [category],
    );
    await db.query(
      `insert into public.products(id,category_id,created_by,name,slug,image_url,image_public_id,price,stock)
       values ($1,$2,$3,'Bear','bear','/bear.png','bear',200,3)`,
      [product, category, admin],
    );
    await db.query(
      `insert into public.custom_orders(id,user_id,title,description,quoted_price,status)
       values ($1,$2,'Flower','Crochet flower',150,'accepted')`,
      [custom, customer],
    );
    await db.query(
      `insert into public.payment_methods(id,created_by,provider,account_name,account_number,account_type,is_active)
       values ($1,$3,'bkash','Tas Made','01700000000','merchant',true),
              ($2,$3,'bkash','Inactive account','01700000001','personal',false)`,
      [receiver, inactive, admin],
    );

    await assert.rejects(start(order, null), { code: "42501" });
    await assert.rejects(start(order, admin), { code: "42501" });
    await assert.rejects(start(order, other), { code: "PT409" });
    await assert.rejects(start(order, customer, 679), { code: "PT409" });
    await assert.rejects(
      start(order, customer, 680, items, { ...delivery, district: "Unknown" }),
      { code: "PT400" },
    );
    await assert.rejects(start(order, customer, 680, [...items, items[0]]), {
      code: "PT400",
    });

    assert.equal((await start(order, customer)).rows[0].id, order);
    assert.equal((await start(order, customer)).rows[0].id, order);
    const saved = await status(order, customer);
    assert.deepEqual(
      {
        total: saved.total,
        delivery: saved.delivery,
        account: saved.account,
        payment: saved.payment,
      },
      {
        total: 680,
        delivery: 130,
        account: {
          name: "Tas Made",
          number: "01700000000",
          type: "merchant",
          active: true,
        },
        payment: null,
      },
    );
    assert.equal(saved.id, order);
    assert.equal(saved.items.length, 2);
    assert.equal(saved.reference, "TAS-ORD001");
    const readReceipt = (actorId, orderId = order) =>
      actor(actorId, "select public.customer_order_receipt($1) as receipt", [
        orderId,
      ]);
    await assert.rejects(readReceipt(null), { code: "42501" });
    await assert.rejects(readReceipt(admin), { code: "42501" });
    await assert.rejects(readReceipt(other), { code: "P0002" });
    const receiptBeforePaying = (await readReceipt(customer)).rows[0].receipt;
    assert.equal(receiptBeforePaying.record.order_number, "TAS-ORD001");
    assert.equal(receiptBeforePaying.related.items.length, 2);
    assert.deepEqual(receiptBeforePaying.related.payments, []);
    assert.deepEqual(receiptBeforePaying.record.payment_method, {
      provider: "bkash",
    });
    assert.deepEqual(
      receiptBeforePaying.related.items.find((item) => !item.custom_order_id)
        .product,
      { image_url: "/bear.png" },
    );
    assert.equal(
      receiptBeforePaying.related.items.find((item) => item.custom_order_id)
        .product,
      null,
    );
    assert.deepEqual(
      (
        await db.query("select stock from public.products where id=$1", [
          product,
        ])
      ).rows,
      [{ stock: 1 }],
    );
    assert.deepEqual(
      (
        await db.query("select status from public.custom_orders where id=$1", [
          custom,
        ])
      ).rows,
      [{ status: "ordered" }],
    );
    assert.equal(
      (
        await db.query(
          "select count(*)::int as count from public.notifications where order_id=$1",
          [order],
        )
      ).rows[0].count,
      1,
    );
    await assert.rejects(status(order, other), { code: "PT404" });
    await assert.rejects(pay(order, other), { code: "PT404" });
    await assert.rejects(pay(order, customer, submission, "invalid"), {
      code: "PT400",
    });
    await assert.rejects(
      start(
        secondOrder,
        customer,
        480,
        [{ product_id: product, quantity: 2 }],
        { ...delivery, zone: "inside" },
      ),
      { code: "PT409" },
    );

    await db.query(
      "update public.payment_methods set is_active=false where id=$1",
      [receiver],
    );
    await assert.rejects(
      start(secondOrder, other, 330, [{ product_id: product, quantity: 1 }]),
      { code: "PT503" },
    );
    assert.equal((await status(order, customer)).account.active, false);
    assert.equal((await pay(order, customer)).rows[0].id, submission);
    assert.equal(
      (await pay(order, customer, randomUUID(), "01800000000", "TRX123"))
        .rows[0].id,
      submission,
    );
    await assert.rejects(pay(order, customer, randomUUID(), "01900000000"), {
      code: "PT409",
    });

    const received = await actor(
      admin,
      `select p.order_id, o.order_number, p.payment_method_id, p.amount, p.receiver_number,
      p.sender_number, p.transaction_id, p.status from public.payments p join public.orders o on p.order_id=o.id`,
    );
    assert.deepEqual(received.rows, [
      {
        order_id: order,
        order_number: saved.reference,
        payment_method_id: receiver,
        amount: "680.00",
        receiver_number: "01700000000",
        sender_number: "01800000000",
        transaction_id: "TRX123",
        status: "pending",
      },
    ]);
    assert.deepEqual(
      (await actor(customer, "select id from public.payments")).rows,
      [],
    );
    await actor(
      admin,
      "select public.cms_review_payment($1,'rejected','Check the sender number')",
      [submission],
    );
    assert.deepEqual((await status(order, customer)).payment, {
      status: "rejected",
      reason: "Check the sender number",
    });
    assert.equal((await pay(order, customer)).rows[0].id, submission);
    const corrected = randomUUID();
    assert.equal(
      (await pay(order, customer, corrected, "01900000000")).rows[0].id,
      corrected,
    );
    await actor(admin, "select public.cms_review_payment($1,'verified',null)", [
      corrected,
    ]);
    assert.equal((await status(order, customer)).payment.status, "verified");
    const paidReceipt = (await readReceipt(customer)).rows[0].receipt;
    assert.deepEqual(
      paidReceipt.related.payments.map(({ status }) => status).sort(),
      ["rejected", "verified"],
    );
    const verifiedReceiptPayment = paidReceipt.related.payments.find(
      ({ status }) => status === "verified",
    );
    assert.equal(verifiedReceiptPayment.transaction_id, "TRX123");
    assert.equal(verifiedReceiptPayment.sender_number, "01900000000");
    assert.equal(verifiedReceiptPayment.verified_by, undefined);
    assert.equal((await status(order, customer)).status, "pending");
    await db.query(
      "update public.payment_methods set is_active=true where id=$1",
      [receiver],
    );
    await start(secondOrder, other, 330, [
      { product_id: product, quantity: 1 },
    ]);
    assert.equal((await status(secondOrder, other)).reference, "TAS-ORD002");
    await assert.rejects(pay(secondOrder, other, randomUUID()), {
      code: "PT409",
    });
    await actor(
      admin,
      "select public.cms_set_order_status($1,'not_completed','Unpaid test order')",
      [secondOrder],
    );
    await assert.rejects(
      pay(secondOrder, other, randomUUID(), "01800000000", "TRX456"),
      { code: "PT409" },
    );
    assert.equal(
      (
        await db.query("select stock from public.products where id=$1", [
          product,
        ])
      ).rows[0].stock,
      1,
    );
    await db.query(
      "update public.users set is_blocked=true,block_reason='Test',blocked_by=$2,blocked_at=now() where id=$1",
      [customer, admin],
    );
    await assert.rejects(status(order, customer), { code: "42501" });
    await assert.rejects(readReceipt(customer), { code: "42501" });
    await assert.rejects(pay(order, customer), { code: "42501" });
  } finally {
    await db.close();
  }
});
