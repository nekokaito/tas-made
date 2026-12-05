import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createDatabase } from "./cms-db.mjs";

const admin = "00000000-0000-4000-8000-000000000001";
const otherAdmin = "00000000-0000-4000-8000-000000000002";
const customer = "00000000-0000-4000-8000-000000000003";
const complaintId = "00000000-0000-4000-8000-000000000004";
let db;

async function actor(id, sql, values = []) {
  return db.transaction(async (tx) => {
    await tx.exec(id ? "set local role authenticated" : "set local role anon");
    if (id)
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [
        id,
      ]);
    return tx.query(sql, values);
  });
}

async function summary(id) {
  const { rows } = await actor(
    id,
    "select public.cms_notification_summary() as summary",
  );
  return rows[0].summary;
}

before(async () => {
  db = await createDatabase();
  await db.query(
    "insert into auth.users values ($1,'admin@local.invalid'),($2,'other@local.invalid'),($3,'customer@local.invalid')",
    [admin, otherAdmin, customer],
  );
  await db.query(
    "insert into public.admins(id,name,email) values ($1,'Admin',''),($2,'Other admin','')",
    [admin, otherAdmin],
  );
  await db.query(
    "insert into public.users(id,name,email) values ($1,'Customer','')",
    [customer],
  );
});

after(async () => await db?.close());

test("orders, payments, requests, and quote responses reach every admin with independent unread counts", async () => {
  const {
    rows: [order],
  } = await db.query(
    `insert into public.orders(user_id,order_number,customer_name,customer_phone,delivery_address,subtotal,delivery_charge,total_amount)
     values ($1,'TAS-TEST','Customer','01700000000','Dhaka',100,0,100) returning id`,
    [customer],
  );
  const {
    rows: [method],
  } = await db.query(
    `insert into public.payment_methods(created_by,provider,account_name,account_number,account_type)
     values ($1,'bkash','Store','01700000001','merchant') returning id`,
    [admin],
  );
  const {
    rows: [payment],
  } = await db.query(
    `insert into public.payments(order_id,payment_method_id,sender_number,transaction_id,amount)
     values ($1,$2,'01700000000','private-transaction-id',100) returning id`,
    [order.id, method.id],
  );
  const {
    rows: [request],
  } = await db.query(
    `insert into public.custom_orders(user_id,title,description,reference_image_url,reference_image_public_id)
     values ($1,'Crochet cat','A pink cat','https://example.invalid/cat.webp','cat') returning id`,
    [customer],
  );
  await db.query(
    "update public.custom_orders set status='quoted', quoted_price=100 where id=$1",
    [request.id],
  );
  await db.query(
    "update public.custom_orders set status='declined' where id=$1",
    [request.id],
  );
  const inboxSql =
    "select id,kind,record_id,message from public.cms_notifications order by created_at, id";
  const { rows } = await actor(admin, inboxSql);
  assert.deepEqual(
    rows.map(({ kind, record_id }) => [kind, record_id]),
    [
      ["customer", customer],
      ["order", order.id],
      ["payment", payment.id],
      ["custom_request", request.id],
      ["quote_response", request.id],
    ],
  );
  assert.match(rows[1].message, /Customer placed order TAS-TEST/);
  assert.doesNotMatch(rows[2].message, /private-transaction-id/);
  assert.deepEqual((await actor(customer, inboxSql)).rows, []);
  assert.deepEqual((await summary(customer)).counts, {
    notifications: 0,
    orders: 0,
    "custom-orders": 0,
    payments: 0,
  });
  await assert.rejects(actor(null, inboxSql), { code: "42501" });

  const { rows: otherInbox } = await actor(otherAdmin, inboxSql);
  assert.equal(otherInbox.length, rows.length);
  await actor(
    admin,
    "update public.cms_notifications set is_read=true where id in ($1,$2)",
    [rows[1].id, otherInbox[1].id],
  );
  assert.deepEqual((await summary(admin)).counts, {
    notifications: 4,
    orders: 0,
    "custom-orders": 1,
    payments: 1,
  });
  assert.deepEqual((await summary(otherAdmin)).counts, {
    notifications: 5,
    orders: 1,
    "custom-orders": 1,
    payments: 1,
  });
  await assert.rejects(
    actor(
      admin,
      "update public.cms_notifications set is_read=false where id=$1",
      [rows[1].id],
    ),
    { code: "42501" },
  );
  await assert.rejects(
    actor(
      admin,
      "update public.cms_notifications set message='edited' where id=$1",
      [rows[1].id],
    ),
    { code: "42501" },
  );
  await assert.rejects(
    actor(customer, "insert into public.cms_notifications default values"),
    { code: "42501" },
  );
});

test("a complaint is delivered once, preserves its text, and is restricted to signed-in customers", async () => {
  const sql = "select public.customer_submit_complaint($1,$2) as id";
  const message = "My package arrived damaged.\nOrder TAS-TEST.";
  await assert.rejects(actor(null, sql, [complaintId, message]), {
    code: "42501",
  });
  await assert.rejects(actor(admin, sql, [complaintId, message]), {
    code: "42501",
  });
  await assert.rejects(actor(customer, sql, [complaintId, "    too short\n"]), {
    code: "22023",
  });
  const previous = await summary(admin);
  for (let attempt = 0; attempt < 2; attempt++) {
    assert.deepEqual(
      (await actor(customer, sql, [complaintId, message])).rows,
      [{ id: complaintId }],
    );
  }
  await assert.rejects(actor(customer, sql, [admin, message]), {
    code: "P0429",
  });
  await assert.rejects(
    actor(customer, "select message from public.customer_complaints"),
    { code: "42501" },
  );
  for (const recipient of [admin, otherAdmin]) {
    const { rows } = await actor(
      recipient,
      "select title,message from public.cms_notifications where kind='complaint'",
    );
    assert.deepEqual(rows, [{ title: "Complaint from Customer", message }]);
  }
  await actor(
    admin,
    "update public.cms_notifications set is_read=true where created_at <= $1",
    [previous.newest.created_at],
  );
  assert.deepEqual((await summary(admin)).counts, {
    notifications: 1,
    orders: 0,
    "custom-orders": 0,
    payments: 0,
  });
  assert.equal((await summary(admin)).newest.is_read, false);
});
