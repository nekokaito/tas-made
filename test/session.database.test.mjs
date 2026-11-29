import { test } from "node:test";
import assert from "node:assert/strict";
import { createDatabase } from "./cms-db.mjs";

test("RLS and privileged functions deny expired sessions for customers and admins", async () => {
  const db = await createDatabase();
  const admin = "00000000-0000-4000-8000-000000000001";
  const customer = "00000000-0000-4000-8000-000000000002";
  try {
    await db.query(
      "insert into auth.users(id,email) values($1,'admin@example.invalid'),($2,'customer@example.invalid')",
      [admin, customer],
    );
    await db.query(
      "insert into public.admins(id,name,email) values($1,'Admin','')",
      [admin],
    );
    await db.query(
      "insert into public.users(id,name,email) values($1,'Customer','')",
      [customer],
    );
    for (const id of [admin, customer]) {
      for (const age of [0, 604799, 604800, 604801]) {
        await db.transaction(async (tx) => {
          const now = Number(
            (await tx.query("select floor(extract(epoch from now())) stamp"))
              .rows[0].stamp,
          );
          await tx.exec("set local role authenticated");
          await tx.query(
            "select set_config('request.jwt.claim.sub',$1,true), set_config('request.jwt.claims',$2,true)",
            [id, JSON.stringify({ amr: [{ timestamp: now - age }], iat: now })],
          );
          const active = age < 604800;
          assert.equal(
            (await tx.query("select private.is_session_active() active"))
              .rows[0].active,
            active,
          );
          assert.equal(
            (
              await tx.query(
                `select * from public.${id === admin ? "admins" : "users"}`,
              )
            ).rows.length,
            active ? 1 : 0,
          );
          if (id === admin && !active) {
            assert.equal(
              (
                await tx.query(
                  "update public.admins set name='Expired' returning id",
                )
              ).rows.length,
              0,
            );
          }
        });
      }
    }
    for (const amr of [
      null,
      [],
      {},
      [{}],
      [{ timestamp: "123" }],
      [{ timestamp: 123 }, {}],
    ]) {
      await db.transaction(async (tx) => {
        await tx.query("select set_config('request.jwt.claims',$1,true)", [
          JSON.stringify({ amr }),
        ]);
        assert.equal(
          (await tx.query("select private.is_session_active() active")).rows[0]
            .active,
          false,
        );
      });
    }
    await assert.rejects(
      db.transaction(async (tx) => {
        await tx.exec("set local role authenticated");
        await tx.query(
          "select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims','{}',true)",
          [admin],
        );
        await tx.query(
          "select public.cms_save_category(null,'Denied','denied')",
        );
      }),
      { code: "42501" },
    );
  } finally {
    await db.close();
  }
});
