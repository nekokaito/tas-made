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
      ["order", order.id],
      ["payment", payment.id],
      ["custom_request", request.id],
      ["quote_response", request.id],
    ],
  );
  assert.match(rows[0].message, /Customer placed order TAS-TEST/);
  assert.doesNotMatch(rows[1].message, /private-transaction-id/);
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
    [rows[0].id, otherInbox[0].id],
  );
  assert.deepEqual((await summary(admin)).counts, {
    notifications: 3,
    orders: 0,
    "custom-orders": 1,
    payments: 1,
  });
  assert.deepEqual((await summary(otherAdmin)).counts, {
    notifications: 4,
    orders: 1,
    "custom-orders": 1,
    payments: 1,
  });
  await assert.rejects(
    actor(
      admin,
      "update public.cms_notifications set is_read=false where id=$1",
      [rows[0].id],
    ),
    { code: "42501" },
  );
  await assert.rejects(
    actor(
      admin,
      "update public.cms_notifications set message='edited' where id=$1",
      [rows[0].id],
    ),
    { code: "42501" },
  );
  await assert.rejects(
    actor(customer, "insert into public.cms_notifications default values"),
    { code: "42501" },
  );
});

test("new customers joining via signup or Google sign-in do not notify CMS admins", async () => {
  const emailCustomer = "00000000-0000-4000-8000-000000000021";
  const googleCustomer = "00000000-0000-4000-8000-000000000022";
  const before = (
    await db.query(
      "select count(*)::int as count from public.cms_notifications",
    )
  ).rows[0].count;

  await db.query(
    `insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data)
     values ($1,'email-join@local.invalid',now(),$2::jsonb)`,
    [
      emailCustomer,
      JSON.stringify({
        customer_signup: "true",
        name: "Email Joiner",
        phone: "01700000021",
      }),
    ],
  );
  await db.query(
    "insert into auth.users(id,email,email_confirmed_at) values ($1,'google-join@local.invalid',now())",
    [googleCustomer],
  );
  await db.query(
    `insert into auth.identities(user_id,provider,identity_data)
     values ($1,'google',$2::jsonb)`,
    [
      googleCustomer,
      JSON.stringify({
        email: "google-join@local.invalid",
        email_verified: true,
        name: "Google Joiner",
      }),
    ],
  );

  const customers = (
    await db.query("select id from public.users where id in ($1,$2)", [
      emailCustomer,
      googleCustomer,
    ])
  ).rows;
  assert.equal(customers.length, 2);

  const after = (
    await db.query(
      "select count(*)::int as count from public.cms_notifications",
    )
  ).rows[0].count;
  assert.equal(after, before);
});

test("a signed-in complaint is delivered once and shows the customer profile only to admins", async () => {
  const sql = "select public.customer_submit_complaint($1,$2) as id";
  const message = "My package arrived damaged.\nOrder TAS-TEST.";
  const imageUrl = "https://example.invalid/customer-photo.webp";
  await db.query("update public.users set image_url=$2 where id=$1", [
    customer,
    imageUrl,
  ]);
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
  const listSql = `select c.id,c.message,u.name,u.image_url
    from public.customer_complaints c left join public.users u on u.id=c.user_id`;
  assert.deepEqual((await actor(customer, listSql)).rows, []);
  await assert.rejects(actor(null, listSql), { code: "42501" });
  for (const recipient of [admin, otherAdmin]) {
    const { rows } = await actor(
      recipient,
      "select title,message from public.cms_notifications where kind='complaint'",
    );
    assert.deepEqual(rows, [{ title: "Complaint from Customer", message }]);
    assert.deepEqual((await actor(recipient, listSql)).rows, [
      { id: complaintId, message, name: "Customer", image_url: imageUrl },
    ]);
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

test("guests can submit once per request ID without an account and share a bounded intake", async () => {
  const sql = "select public.customer_submit_complaint($1,$2) as id";
  const guestId = "00000000-0000-4000-8000-000000000005";
  const extraId = "00000000-0000-4000-8000-000000000006";
  const message = "The package was missing an item.";
  await assert.rejects(actor(null, sql, [guestId, "short"]), { code: "22023" });
  for (let attempt = 0; attempt < 2; attempt++) {
    assert.deepEqual((await actor(null, sql, [guestId, message])).rows, [
      { id: guestId },
    ]);
  }
  await assert.rejects(actor(null, sql, [guestId, "A different complaint."]), {
    code: "23505",
  });
  assert.deepEqual(
    (
      await actor(
        admin,
        "select message from public.customer_complaints where id=$1",
        [guestId],
      )
    ).rows,
    [{ message }],
  );
  assert.deepEqual(
    (
      await actor(
        admin,
        "select title,message from public.cms_notifications where record_id=$1",
        [guestId],
      )
    ).rows,
    [{ title: "Complaint from Anonymous", message }],
  );
  await db.query(
    "insert into public.customer_complaints(id,message) select gen_random_uuid(),$1 from generate_series(1,11)",
    [message],
  );
  await assert.rejects(actor(null, sql, [extraId, message]), { code: "P0429" });
  assert.deepEqual((await actor(null, sql, [guestId, message])).rows, [
    { id: guestId },
  ]);

  await actor(
    admin,
    "select public.cms_block_customer($1,true,'Test restriction')",
    [customer],
  );
  await assert.rejects(actor(customer, sql, [extraId, message]), {
    code: "42501",
  });
});

test("email delivery is opt-in and the worker exclusively claims, retries, and finishes new alerts", async () => {
  const read = (id) =>
    actor(id, "select public.cms_notification_email_settings() as data");
  const save = (id, email) =>
    actor(id, "select public.cms_save_notification_email($1) as data", [email]);
  const worker = (sql, values = []) =>
    db.transaction(async (tx) => {
      await tx.exec("set local role service_role");
      const { rows } = await tx.query(sql, values);
      return rows[0].data;
    });
  const claim = () =>
    worker("select public.cms_claim_notification_email() as data");
  const claimGmail = () =>
    worker("select public.cms_claim_gmail_notification_email() as data");
  const settle = (job, outcome) =>
    worker(
      "select public.cms_finish_notification_email($1,$2,$3,120,$4) as data",
      [
        job.id,
        job.leaseId,
        outcome,
        outcome === "sent" ? null : "Test email retry",
      ],
    );
  const addAlert = async (owner) => {
    const { rows } = await db.query(
      `insert into public.cms_notifications(admin_id,kind,record_id,title,message)
       values ($1,'order',gen_random_uuid(),'New order','An order was placed.') returning id`,
      [owner],
    );
    return rows[0].id;
  };

  await assert.rejects(read(null), /permission denied/i);
  await assert.rejects(
    save(customer, "customer@example.com"),
    /Admin access required/i,
  );
  await assert.rejects(save(admin, "not-an-inbox"), /check constraint/i);
  await assert.rejects(
    actor(admin, "select public.cms_claim_notification_email()"),
    /permission denied/i,
  );
  await assert.rejects(
    actor(admin, "select public.cms_claim_gmail_notification_email()"),
    /permission denied/i,
  );
  await assert.rejects(
    actor(admin, "select * from private.cms_notification_email_queue"),
    /permission denied/i,
  );
  const oldAlert = await addAlert(admin);
  assert.equal(await claim(), null);
  assert.equal(
    (await save(admin, "alerts@example.com")).rows[0].data.email,
    "alerts@example.com",
  );
  assert.equal((await read(otherAdmin)).rows[0].data.email, null);
  assert.equal(await claim(), null);

  const alert = await addAlert(admin);
  const [first, second] = await Promise.all([claim(), claim()]);
  const job = first ?? second;
  assert.ok(first === null || second === null);
  assert.equal(job.id, alert);
  assert.equal(job.email, "alerts@example.com");
  assert.equal(job.message, "An order was placed.");
  assert.equal(await settle(job, "uncertain"), true);
  assert.equal((await read(admin)).rows[0].data.pending, 1);
  assert.equal((await read(admin)).rows[0].data.lastError, "Test email retry");
  assert.equal(await claim(), null);
  await db.query(
    "update private.cms_notification_email_queue set next_attempt_at = now() where notification_id = $1",
    [alert],
  );
  const retry = await claim();
  assert.equal(retry.id, job.id);
  assert.notEqual(retry.leaseId, job.leaseId);
  assert.equal(await settle(job, "sent"), false);
  assert.equal(await settle(retry, "sent"), true);
  assert.equal(await claim(), null);
  const delivered = (await read(admin)).rows[0].data;
  assert.equal(delivered.pending, 0);
  assert.ok(delivered.lastSentAt);
  assert.equal(
    (
      await db.query(
        "select id from public.cms_notifications where id in ($1,$2)",
        [oldAlert, alert],
      )
    ).rows.length,
    2,
  );

  const uncertain = await addAlert(admin);
  const attempted = await claim();
  assert.equal(attempted.id, uncertain);
  await db.query(
    "update private.cms_notification_email_queue set leased_at = now() - interval '24 hours', next_attempt_at = now() where notification_id = $1",
    [uncertain],
  );
  assert.equal(await claim(), null);
  assert.equal((await read(admin)).rows[0].data.failed, 1);

  const interrupted = await addAlert(admin);
  const gmailJob = await claimGmail();
  assert.equal(gmailJob.id, interrupted);
  assert.equal(gmailJob.email, "alerts@example.com");
  await db.query(
    "update private.cms_notification_email_queue set next_attempt_at = now() where notification_id = $1",
    [interrupted],
  );
  assert.equal(await claimGmail(), null);
  const interruptedSettings = (await read(admin)).rows[0].data;
  assert.equal(interruptedSettings.failed, 2);
  assert.match(
    interruptedSettings.lastError,
    /Previous email delivery could not be confirmed/,
  );

  const pending = await addAlert(admin);
  assert.equal(
    (await save(admin, "alerts@example.com")).rows[0].data.pending,
    1,
  );
  const changed = (await save(admin, "new@example.com")).rows[0].data;
  assert.equal(changed.pending, 0);
  assert.equal(changed.failed, 0);
  assert.equal(await claim(), null);
  assert.equal(
    (
      await db.query("select id from public.cms_notifications where id = $1", [
        pending,
      ])
    ).rows.length,
    1,
  );
  await save(admin, null);
  await addAlert(admin);
  assert.equal(await claimGmail(), null);
});

test("customer Gmail queues new events for the verified owner and respects email preferences", async () => {
  const recipient = "00000000-0000-4000-8000-000000000016";
  await db.query(
    "insert into auth.users(id,email,email_confirmed_at) values ($1,'recipient@local.invalid',now())",
    [recipient],
  );
  await db.query(
    "insert into public.users(id,name,email) values ($1,'Recipient','old-profile@local.invalid')",
    [recipient],
  );

  const worker = (sql, values = []) =>
    db.transaction(async (tx) => {
      await tx.exec("set local role service_role");
      return (await tx.query(sql, values)).rows[0].data;
    });
  const claim = () =>
    worker("select public.customer_claim_notification_email() as data");
  const finish = ({ id, leaseId }) =>
    worker(
      "select public.customer_finish_notification_email($1,$2,'sent',0,null) as data",
      [id, leaseId],
    );
  const place = async (number) =>
    (
      await db.query(
        `insert into public.orders
    (user_id, order_number, customer_name, customer_phone, customer_email, delivery_address, subtotal, delivery_charge, total_amount)
    values ($1,$2,'Recipient','01700000000','checkout@local.invalid','Dhaka',100,0,100) returning id`,
        [recipient, number],
      )
    ).rows[0].id;
  const setEmail = (enabled) =>
    actor(recipient, "select public.customer_save_notification_email($1)", [
      enabled,
    ]);
  await assert.rejects(
    actor(customer, "select public.customer_claim_notification_email()"),
    { code: "42501" },
  );
  await assert.rejects(
    actor(admin, "select public.customer_save_notification_email(false)"),
    { code: "42501" },
  );

  const orderId = await place("TAS-EMAIL-FIRST");
  const placed = await claim();
  assert.equal(placed.title, "Order placed");
  assert.equal(placed.email, "recipient@local.invalid");
  assert.equal(placed.orderId, orderId);
  assert.equal(placed.orderStatus, "pending");
  assert.equal(placed.receiptAvailable, false);
  assert.equal(await claim(), null);
  assert.equal(await finish(placed), true);

  const {
    rows: [method],
  } = await db.query(
    `insert into public.payment_methods
    (created_by,provider,account_name,account_number,account_type)
    values ($1,'bkash','Store','01700000009','merchant') returning id`,
    [admin],
  );
  const {
    rows: [payment],
  } = await db.query(
    `insert into public.payments
    (order_id,payment_method_id,sender_number,transaction_id,amount)
    values ($1,$2,'01700000000','email-payment',100) returning id`,
    [orderId, method.id],
  );
  const submitted = await claim();
  assert.equal(submitted.title, "Payment pending review");
  assert.equal(submitted.receiptAvailable, false);
  await finish(submitted);
  await actor(admin, "select public.cms_review_payment($1,'verified',null)", [
    payment.id,
  ]);
  const verified = await claim();
  assert.equal(verified.title, "Payment verified");
  assert.equal(verified.orderStatus, "pending");
  assert.equal(verified.receiptAvailable, true);
  await finish(verified);
  await actor(
    admin,
    "select public.cms_set_order_status($1,'completed',null)",
    [orderId],
  );
  const completed = await claim();
  assert.equal(completed.title, "Order completed");
  assert.equal(completed.receiptAvailable, true);
  await finish(completed);

  const cancelledId = await place("TAS-EMAIL-CLOSED");
  await finish(await claim());
  await actor(
    admin,
    "select public.cms_set_order_status($1,'not_completed','Unavailable')",
    [cancelledId],
  );
  const cancelled = await claim();
  assert.equal(cancelled.title, "Order not completed");
  assert.equal(cancelled.receiptAvailable, false);
  await finish(cancelled);

  await place("TAS-EMAIL-QUEUED");
  await setEmail(false);
  await place("TAS-EMAIL-OFF");
  await setEmail(true);
  assert.equal(await claim(), null);
  const inbox = await actor(
    recipient,
    "select title from public.notifications where title = 'Order placed'",
  );
  assert.equal(inbox.rows.length, 4);

  await place("TAS-EMAIL-OLD-ADDRESS");
  await db.query(
    "update auth.users set email = 'new-address@local.invalid' where id = $1",
    [recipient],
  );
  assert.equal(await claim(), null);
  await place("TAS-EMAIL-NEW-ADDRESS");
  const newAddress = await claim();
  assert.equal(newAddress.email, "new-address@local.invalid");
  await db.query(
    "update private.customer_notification_email_queue set next_attempt_at = now() where notification_id = $1",
    [newAddress.id],
  );
  assert.equal(await claim(), null);
  assert.equal(await finish(newAddress), false);
});
