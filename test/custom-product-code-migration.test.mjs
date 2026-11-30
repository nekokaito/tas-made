import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createDatabase } from "./cms-db.mjs";

test("custom product codes backfill requests, remain unique and immutable, and grow beyond three digits", async () => {
  const db = await createDatabase({
    through: "20261129150000_customer_custom_requests.sql",
  });
  try {
    const user = "00000000-0000-4000-8000-000000000001";
    await db.query(
      "insert into auth.users(id,email) values($1,'customer@codes.invalid')",
      [user],
    );
    await db.query(
      "insert into public.users(id,name,email,phone) values($1,'Customer','','01700000000')",
      [user],
    );
    const original = (
      await db.query(
        "insert into public.custom_orders(user_id,title,description) values($1,'First','First description'),($1,'Second','Second description') returning id,title,description",
        [user],
      )
    ).rows;
    await db.exec(
      await readFile(
        new URL(
          "../supabase/migrations/20261129160000_custom_product_codes.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    const rows = (
      await db.query(
        "select id,title,description,product_code from public.custom_orders order by title",
      )
    ).rows;
    assert.deepEqual(
      rows.map(({ id, title, description }) => ({ id, title, description })),
      original,
    );
    assert.deepEqual(rows.map((row) => row.product_code).sort(), [
      "TAS-CS001",
      "TAS-CS002",
    ]);
    await assert.rejects(
      db.query(
        "update public.custom_orders set product_code='TAS-CS999' where id=$1",
        [rows[0].id],
      ),
      { code: "23514" },
    );
    await assert.rejects(
      db.query(
        "insert into public.custom_orders(user_id,title,description,product_code) values($1,'Duplicate','Details','TAS-CS001')",
        [user],
      ),
      { code: "23505" },
    );
    await assert.rejects(
      db.query(
        "insert into public.custom_orders(user_id,title,description,product_code) values($1,'Invalid','Details','TAS-PR001')",
        [user],
      ),
      { code: "23514" },
    );
    await db.exec("select setval('private.custom_product_code_seq',999,true)");
    const next = (
      await db.query(
        "insert into public.custom_orders(user_id,title,description) values($1,'New','New description') returning product_code",
        [user],
      )
    ).rows[0];
    assert.equal(next.product_code, "TAS-CS1000");
  } finally {
    await db.close();
  }
});
