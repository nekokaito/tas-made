import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createDatabase } from "./cms-db.mjs";

test("customers read only their own orders; guests and blocked customers cannot read them", async () => {
  const db = await createDatabase();
  const customer = randomUUID();
  const other = randomUUID();
  const admin = randomUUID();
  const actor = (id, sql) =>
    db.transaction(async (tx) => {
      await tx.exec("set local role authenticated");
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [
        id,
      ]);
      return tx.query(sql);
    });
  try {
    await db.query(
      "insert into auth.users(id,email) values($1,'orders-admin@example.invalid')",
      [admin],
    );
    await db.query(
      "insert into public.admins(id,name,email) values($1,'Admin','')",
      [admin],
    );
    await db.query(
      "insert into auth.users(id,email) values($1,'orders-one@example.invalid'),($2,'orders-two@example.invalid')",
      [customer, other],
    );
    await db.query(
      "insert into public.users(id,name,email) values($1,'One',''),($2,'Two','')",
      [customer, other],
    );
    await db.query(
      `insert into public.orders(user_id,order_number,customer_name,customer_phone,delivery_address,subtotal,delivery_charge,total_amount)
      values($1,'ORDER-ONE','One','01700000000','Dhaka',100,0,100),($2,'ORDER-TWO','Two','01700000001','Dhaka',200,0,200)`,
      [customer, other],
    );
    assert.deepEqual(
      (await actor(customer, "select order_number from public.orders")).rows,
      [{ order_number: "ORDER-ONE" }],
    );
    assert.deepEqual(
      (await actor(other, "select order_number from public.orders")).rows,
      [{ order_number: "ORDER-TWO" }],
    );
    await assert.rejects(
      actor(customer, "update public.orders set status='completed'"),
      { code: "42501" },
    );
    await assert.rejects(
      db.transaction(async (tx) => {
        await tx.exec("set local role anon");
        return tx.query("select * from public.orders");
      }),
      { code: "42501" },
    );
    await db.query(
      "update public.users set is_blocked=true,block_reason='Test restriction',blocked_by=$2,blocked_at=now() where id=$1",
      [customer, admin],
    );
    assert.equal(
      (await actor(customer, "select * from public.orders")).rows.length,
      0,
    );
  } finally {
    await db.close();
  }
});
