import { test } from "node:test";
import assert from "node:assert/strict";
import { createDatabase } from "./cms-db.mjs";

test("onboarding status persists per customer and denies guest, cross-account and blocked access", async () => {
  const db = await createDatabase();
  const first = "00000000-0000-4000-8000-000000000001";
  const second = "00000000-0000-4000-8000-000000000002";
  const admin = "00000000-0000-4000-8000-000000000003";
  const as = (role, id, sql, args) =>
    db.transaction(async (tx) => {
      if (role === "anon") await tx.exec("set local role anon");
      else await tx.exec("set local role authenticated");
      if (id)
        await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [
          id,
        ]);
      return tx.query(sql, args);
    });
  const customer = (id, sql, args) => as("authenticated", id, sql, args);
  const read = (id) =>
    customer(id, "select status from public.customer_onboarding");
  const save = (id, status) =>
    customer(id, "select public.customer_save_onboarding($1) as status", [
      status,
    ]);

  try {
    await db.query(
      "insert into auth.users(id,email) values($1,'first@example.invalid'),($2,'second@example.invalid'),($3,'admin@example.invalid')",
      [first, second, admin],
    );
    await db.query(
      "insert into public.users(id,name,email) values($1,'First',''),($2,'Second','')",
      [first, second],
    );
    await db.query(
      "insert into public.admins(id,name,email) values($1,'Admin','')",
      [admin],
    );
    assert.deepEqual((await read(first)).rows, []);
    assert.deepEqual((await save(first, "dismissed")).rows, [
      { status: "dismissed" },
    ]);
    assert.deepEqual((await read(first)).rows, [{ status: "dismissed" }]);
    assert.deepEqual((await read(second)).rows, []);
    await assert.rejects(
      customer(
        second,
        "insert into public.customer_onboarding(customer_id,status) values($1,'completed')",
        [first],
      ),
      { code: "42501" },
    );
    await assert.rejects(save(second, "unseen"), { code: "23514" });
    assert.deepEqual((await save(first, "completed")).rows, [
      { status: "completed" },
    ]);
    assert.deepEqual((await save(first, "dismissed")).rows, [
      { status: "completed" },
    ]);
    await assert.rejects(
      as("anon", null, "select public.customer_save_onboarding('completed')"),
      { code: "42501" },
    );
    await assert.rejects(save(admin, "completed"), { code: "42501" });
    await db.query(
      "update public.users set is_blocked=true, block_reason='Test', blocked_by=$2, blocked_at=now() where id=$1",
      [first, admin],
    );
    assert.deepEqual((await read(first)).rows, []);
    await assert.rejects(save(first, "completed"), { code: "42501" });
  } finally {
    await db.close();
  }
});
