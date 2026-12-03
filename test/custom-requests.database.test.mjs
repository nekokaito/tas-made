import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createDatabase } from "./cms-db.mjs";

test("product requests are customer-owned, limited to zero stock and share the quote-to-bag flow", async () => {
  const db = await createDatabase();
  const [admin, customer, other, soldOut, inStock, archived] =
    Array.from({ length: 6 }, () => randomUUID());
  const actor = (id, sql, values = []) => db.transaction(async (tx) => {
    await tx.exec(id ? "set local role authenticated" : "set local role anon");
    if (id) await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [id]);
    return tx.query(sql, values);
  });
  const request = (id, product) => actor(
    id, "select public.customer_request_product($1) as id", [product],
  ).then(({ rows }) => rows[0].id);

  try {
    await db.query(
      "insert into auth.users(id,email) values($1,'admin@products.invalid'),($2,'owner@products.invalid'),($3,'other@products.invalid')",
      [admin, customer, other],
    );
    await db.query("insert into public.admins(id,name,email) values($1,'Admin','')", [admin]);
    await db.query(
      "insert into public.users(id,name,email) values($1,'Owner',''),($2,'Other','')",
      [customer, other],
    );
    await db.query(
      `with category as (insert into public.categories(name,slug) values('Cats','cats') returning id)
       insert into public.products(id,category_id,created_by,name,slug,stock,price,is_active,image_url,image_public_id)
       select item.id, category.id, $4, item.name, item.slug, item.stock, 450, item.active,
         'https://example.invalid/' || item.slug || '.png', item.slug
       from category cross join (values ($1::uuid,'Cat','cat',0,true),
         ($2::uuid,'Dog','dog',2,true), ($3::uuid,'Owl','owl',0,false))
       as item(id,name,slug,stock,active)`,
      [soldOut, inStock, archived, admin],
    );

    await assert.rejects(request(null, soldOut), { code: "42501" });
    await assert.rejects(request(admin, soldOut), { code: "42501" });
    await assert.rejects(request(customer, archived), { code: "P0002" });
    await assert.rejects(request(customer, inStock), { code: "P0001" });
    await assert.rejects(request(customer, randomUUID()), { code: "P0002" });
    assert.deepEqual((await actor(null, "select stock from public.products where id=$1", [soldOut])).rows, [{ stock: 0 }]);

    const [id, duplicate] = await Promise.all([
      request(customer, soldOut), request(customer, soldOut),
    ]);
    assert.equal(duplicate, id);
    const row = (await actor(customer,
      "select title,status,is_product_request,reference_product_id,reference_image_public_id from public.custom_orders where id=$1", [id],
    )).rows[0];
    assert.deepEqual(row, {
      title: "Cat", status: "pending", is_product_request: true,
      reference_product_id: soldOut, reference_image_public_id: null,
    });
    assert.deepEqual((await actor(other, "select id from public.custom_orders where id=$1", [id])).rows, []);
    assert.notEqual(await request(other, soldOut), id);
    assert.equal((await actor(customer, "select id from public.notifications where custom_order_id=$1", [id])).rows.length, 1);

    const cart = async () => (await db.query(
      "select quantity from public.cart_items where custom_order_id=$1", [id],
    )).rows;
    await actor(admin, "select public.cms_review_request($1,'quoted',450,'Can make again')", [id]);
    assert.deepEqual(await cart(), []);
    await actor(customer, "select public.customer_review_quote($1,'accepted')", [id]);
    await actor(customer, "select public.customer_review_quote($1,'accepted')", [id]);
    assert.deepEqual(await cart(), [{ quantity: 1 }]);
    assert.equal(await request(customer, soldOut), id);
    assert.deepEqual((await actor(null, "select stock from public.products where id=$1", [soldOut])).rows, [{ stock: 0 }]);

    await actor(admin, "select public.cms_block_customer($1,true,'Fixture block')", [customer]);
    await assert.rejects(request(customer, soldOut), { code: "42501" });
  } finally {
    await db.close();
  }
});

test("notification migrations deliver existing and new custom request notices only to their owner", async () => {
  const db = await createDatabase({
    through: "20261130100000_custom_request_picture_required.sql",
  });
  const admin = randomUUID();
  const customer = randomUUID();
  const other = randomUUID();
  const pending = randomUUID();
  const quoted = randomUUID();
  const rejected = randomUUID();
  const newRequest = randomUUID();
  const actor = (id, sql, values = []) =>
    db.transaction(async (tx) => {
      await tx.exec("set local role authenticated");
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [
        id,
      ]);
      return tx.query(sql, values);
    });
  const submit = (id) =>
    actor(
      customer,
      "select public.customer_submit_request($1,'Custom cat','A blue crochet cat',null,$2)",
      [id, `tasmade/custom-orders/${customer}/${id}`],
    );
  const unread = (id) =>
    actor(
      id,
      "select custom_order_id, title, message from public.notifications where not is_read order by title",
    ).then(({ rows }) => rows);
  const migrate = async (filename) => {
    const directory = new URL("../supabase/migrations/", import.meta.url);
    await db.exec(await readFile(new URL(filename, directory), "utf8"));
  };

  try {
    await db.query(
      "insert into auth.users(id,email) values($1,'admin@requests.invalid'),($2,'owner@requests.invalid'),($3,'other@requests.invalid')",
      [admin, customer, other],
    );
    await db.query(
      "insert into public.admins(id,name,email) values($1,'Admin','')",
      [admin],
    );
    await db.query(
      "insert into public.users(id,name,email) values($1,'Owner',''),($2,'Other','')",
      [customer, other],
    );
    for (const id of [pending, quoted, rejected]) await submit(id);
    await actor(admin, "select public.cms_review_request($1,'quoted',150,'')", [
      quoted,
    ]);
    await actor(
      admin,
      "select public.cms_review_request($1,'rejected',null,'Cannot make this design')",
      [rejected],
    );
    assert.deepEqual(await unread(customer), []);

    await migrate("20261201090000_customer_notifications.sql");
    await submit(newRequest);
    const backfill =
      "20261202090000_backfill_pending_custom_request_notifications.sql";
    await migrate(backfill);
    await migrate(backfill);
    const notices = await unread(customer);
    assert.equal(notices.length, 4);
    assert.equal(
      new Set(notices.map((notice) => notice.custom_order_id)).size,
      4,
    );
    const noticesByRequest = new Map(
      notices.map((notice) => [notice.custom_order_id, notice]),
    );
    for (const id of [pending, newRequest]) {
      assert.equal(noticesByRequest.get(id)?.title, "Custom request pending");
      assert.equal(
        noticesByRequest.get(id)?.message,
        "Custom cat is awaiting review.",
      );
    }
    assert.equal(
      noticesByRequest.get(quoted)?.title,
      "Your custom quote is ready",
    );
    assert.equal(
      noticesByRequest.get(rejected)?.title,
      "Custom request rejected",
    );
    assert.equal(
      noticesByRequest.get(rejected)?.message,
      "Cannot make this design",
    );
    assert.deepEqual(await unread(other), []);
  } finally {
    await db.close();
  }
});

test("custom requests enforce ownership, pending submission, admin review and customer-only acceptance", async () => {
  const db = await createDatabase();
  const admin = randomUUID(),
    customer = randomUUID(),
    other = randomUUID();
  const actor = (id, sql, values = []) =>
    db.transaction(async (tx) => {
      await tx.exec("set local role authenticated");
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [
        id,
      ]);
      return tx.query(sql, values);
    });
  const submit =
    "select public.customer_submit_request($1,'Custom cat','A blue crochet cat',null,'tasmade/custom-orders/' || auth.uid()::text || '/' || $1::uuid::text)";
  const decision = "select public.customer_review_quote($1,$2)";
  try {
    await db.query(
      "insert into auth.users(id,email) values($1,'admin@requests.invalid'),($2,'one@requests.invalid'),($3,'two@requests.invalid')",
      [admin, customer, other],
    );
    await db.query(
      "insert into public.admins(id,name,email) values($1,'Admin','')",
      [admin],
    );
    await db.query(
      "insert into public.users(id,name,email,phone) values($1,'One','','01700000000'),($2,'Two','','01700000001')",
      [customer, other],
    );
    const id = randomUUID();
    await assert.rejects(
      actor(
        customer,
        "select public.customer_submit_request($1,'Custom cat','A blue crochet cat',null,null)",
        [randomUUID()],
      ),
      { code: "23514" },
    );
    const photoId = randomUUID();
    const photoPublicId = `tasmade/custom-orders/${customer}/${photoId}`;
    await actor(
      customer,
      "select public.customer_submit_request($1,'Photo request','A blue crochet cat',null,$2)",
      [photoId, photoPublicId],
    );
    assert.equal(
      (
        await actor(
          customer,
          "select reference_image_public_id from public.custom_orders where id=$1",
          [photoId],
        )
      ).rows[0].reference_image_public_id,
      photoPublicId,
    );
    await assert.rejects(
      actor(
        customer,
        "select public.customer_submit_request($1,'Photo request','A blue crochet cat',null,$2)",
        [randomUUID(), photoPublicId],
      ),
      { code: "23514" },
    );
    await assert.rejects(
      actor(
        customer,
        "select public.customer_submit_request($1,'','A blue crochet cat',null,null)",
        [randomUUID()],
      ),
      { code: "23514" },
    );
    await assert.rejects(
      actor(
        customer,
        "select public.customer_submit_request($1,'Custom cat','Short',null,null)",
        [randomUUID()],
      ),
      { code: "23514" },
    );
    await assert.rejects(
      actor(
        customer,
        "select public.customer_submit_request($1,'Custom cat','A blue crochet cat',$2,'tasmade/custom-orders/' || auth.uid()::text || '/' || $1::uuid::text)",
        [randomUUID(), randomUUID()],
      ),
      { code: "P0002" },
    );
    await actor(customer, submit, [id]);
    await actor(customer, submit, [id]);
    const pending = (
      await actor(customer, "select * from public.custom_orders")
    ).rows;
    assert.equal(pending.length, 2);
    assert.equal(pending[0].status, "pending");
    assert.equal(pending[0].quoted_price, null);
    assert.equal(
      (await actor(other, "select * from public.custom_orders")).rows.length,
      0,
    );
    assert.equal(
      (await actor(admin, "select * from public.custom_orders")).rows.length,
      2,
    );
    await assert.rejects(actor(other, submit, [id]), { code: "42501" });
    await assert.rejects(actor(admin, submit, [randomUUID()]), {
      code: "42501",
    });
    await assert.rejects(
      actor(
        customer,
        "select public.customer_submit_request($1,'Changed','A blue crochet cat',null,'tasmade/custom-orders/' || auth.uid()::text || '/' || $1::uuid::text)",
        [id],
      ),
      { code: "40001" },
    );
    await assert.rejects(actor(customer, decision, [id, "accepted"]), {
      code: "40001",
    });
    await assert.rejects(
      actor(
        customer,
        "select public.cms_review_request($1,'quoted',100,'Note')",
        [id],
      ),
      { code: "42501" },
    );
    await actor(
      admin,
      "select public.cms_review_request($1,'quoted',450.50,'We can make this in cotton')",
      [id],
    );
    const quoted = (
      await actor(customer, "select * from public.custom_orders where id=$1", [
        id,
      ])
    ).rows[0];
    assert.equal(quoted.status, "quoted");
    assert.equal(Number(quoted.quoted_price), 450.5);
    assert.equal(quoted.admin_note, "We can make this in cotton");
    await assert.rejects(actor(other, decision, [id, "accepted"]), {
      code: "P0002",
    });
    await assert.rejects(actor(admin, decision, [id, "accepted"]), {
      code: "42501",
    });
    await actor(customer, decision, [id, "accepted"]);
    await Promise.all([
      actor(customer, decision, [id, "accepted"]),
      actor(customer, decision, [id, "accepted"]),
    ]);
    const accepted = (
      await actor(customer, "select * from public.custom_orders where id=$1", [
        id,
      ])
    ).rows[0];
    assert.equal(accepted.status, "accepted");
    assert.ok(accepted.accepted_at);
    const items = (
      await db.query(
        "select * from public.cart_items where custom_order_id=$1",
        [id],
      )
    ).rows;
    assert.equal(items.length, 1);
    assert.equal(items[0].quantity, 1);
    await assert.rejects(actor(customer, decision, [id, "declined"]), {
      code: "40001",
    });
    await assert.rejects(
      actor(
        customer,
        "update public.custom_orders set quoted_price=1 where id=$1",
        [id],
      ),
      { code: "42501" },
    );
    await assert.rejects(
      actor(
        admin,
        "select public.cms_review_request($1,'quoted',1,'Changed')",
        [id],
      ),
      { code: "40001" },
    );
    assert.deepEqual(
      (
        await db.query(
          "select title from public.notifications where custom_order_id=$1 order by title",
          [id],
        )
      ).rows.map((row) => row.title),
      [
        "Custom request pending",
        "You accepted the quote",
        "Your custom quote is ready",
      ],
    );
    const history =
      "select is_read from public.notifications where custom_order_id=$1";
    const clear =
      "update public.notifications set is_read=true where custom_order_id=$1 returning id";
    assert.equal((await actor(other, history, [id])).rows.length, 0);
    assert.equal((await actor(other, clear, [id])).rows.length, 0);
    assert.equal((await actor(customer, clear, [id])).rows.length, 3);
    assert.equal((await actor(customer, clear, [id])).rows.length, 0);
    assert.deepEqual(
      (await actor(customer, history, [id])).rows,
      Array(3).fill({ is_read: true }),
    );
    await assert.rejects(
      actor(customer, "update public.notifications set title='forged'"),
      { code: "42501" },
    );
    const declined = randomUUID();
    await actor(customer, submit, [declined]);
    await actor(admin, "select public.cms_review_request($1,'quoted',200,'')", [
      declined,
    ]);
    await actor(customer, decision, [declined, "declined"]);
    await assert.rejects(actor(customer, decision, [declined, "accepted"]), {
      code: "40001",
    });
    assert.equal(
      (
        await db.query(
          "select count(*)::int n from public.cart_items where custom_order_id=$1",
          [declined],
        )
      ).rows[0].n,
      0,
    );
    const rejected = randomUUID();
    await actor(customer, submit, [rejected]);
    await assert.rejects(
      actor(admin, "select public.cms_review_request($1,'rejected',null,'')", [
        rejected,
      ]),
      { code: "23514" },
    );
    await actor(
      admin,
      "select public.cms_review_request($1,'rejected',null,'We cannot make this design')",
      [rejected],
    );
    assert.equal(
      (
        await actor(
          customer,
          "select admin_note from public.custom_orders where id=$1",
          [rejected],
        )
      ).rows[0].admin_note,
      "We cannot make this design",
    );
    await actor(admin, "select public.cms_block_customer($1,true,'Blocked')", [
      customer,
    ]);
    assert.equal(
      (await actor(customer, "select * from public.custom_orders")).rows.length,
      0,
    );
    await assert.rejects(actor(customer, submit, [randomUUID()]), {
      code: "42501",
    });
    await assert.rejects(actor(customer, decision, [id, "accepted"]), {
      code: "42501",
    });
    await assert.rejects(
      db.transaction(async (tx) => {
        await tx.exec("set local role anon");
        return tx.query(submit, [randomUUID()]);
      }),
      { code: "42501" },
    );
  } finally {
    await db.close();
  }
});
