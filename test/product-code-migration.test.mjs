import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createDatabase } from "./cms-db.mjs";

test("product codes backfill existing products without shortening old text or changing UUIDs", async () => {
  const db = await createDatabase({
    through: "20261128073649_initial_schema.sql",
  });
  try {
    await db.exec(`
      insert into auth.users values('00000000-0000-4000-8000-000000000001','admin@example.invalid');
      insert into public.admins(id,name,email) values('00000000-0000-4000-8000-000000000001','Admin','');
      insert into public.categories(id,name,slug) values('00000000-0000-4000-8000-000000000002','Crochet','crochet');
      insert into public.products(id,category_id,created_by,name,slug,image_url,image_public_id,price,description)
      select gen_random_uuid(),'00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001',
        repeat('n',60),'legacy-'||n,'https://example.invalid/cat.webp','cat-'||n,100,repeat('d',200)
      from generate_series(1,2) n;
    `);
    const original = (
      await db.query(
        "select id,name,description from public.products order by id",
      )
    ).rows;
    for (const filename of [
      "20261128080000_product_text_limits.sql",
      "20261128090000_product_codes.sql",
    ])
      await db.exec(
        await readFile(
          new URL(`../supabase/migrations/${filename}`, import.meta.url),
          "utf8",
        ),
      );
    const rows = (
      await db.query(
        "select id,name,description,product_code from public.products order by id",
      )
    ).rows;
    assert.deepEqual(
      rows.map(({ id, name, description }) => ({ id, name, description })),
      original,
    );
    assert.deepEqual(rows.map((row) => row.product_code).sort(), [
      "TAS-PR001",
      "TAS-PR002",
    ]);
  } finally {
    await db.close();
  }
});
