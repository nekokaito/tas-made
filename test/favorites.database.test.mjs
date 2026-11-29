import { test } from "node:test";
import assert from "node:assert/strict";
import { createDatabase } from "./cms-db.mjs";

test("favorites RLS enforces ownership, active membership, active products and idempotence", async () => {
  const db = await createDatabase();
  const admin = "00000000-0000-4000-8000-000000000001";
  const customer = "00000000-0000-4000-8000-000000000002";
  const other = "00000000-0000-4000-8000-000000000003";
  const actor = (id, sql, values = []) =>
    db.transaction(async (tx) => {
      await tx.exec("set local role authenticated");
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [
        id,
      ]);
      return tx.query(sql, values);
    });
  try {
    await db.query(
      "insert into auth.users(id,email) values($1,'admin@favorites.invalid'),($2,'one@favorites.invalid'),($3,'two@favorites.invalid')",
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
    const category = (
      await db.query(
        "insert into public.categories(name,slug) values('Favorites','favorites') returning id",
      )
    ).rows[0].id;
    const products = (
      await db.query(
        `insert into public.products(category_id,created_by,name,slug,image_url,image_public_id,is_active,price)
      values($1,$2,'Active','active','https://example.invalid/a.jpg','a',true,100),
      ($1,$2,'Inactive','inactive','https://example.invalid/b.jpg','b',false,100) returning id,is_active`,
        [category, admin],
      )
    ).rows;
    const active = products.find((product) => product.is_active).id;
    const inactive = products.find((product) => !product.is_active).id;
    const insert =
      "insert into public.favorites(user_id,product_id) values($1,$2) on conflict(user_id,product_id) do nothing";
    await actor(customer, insert, [customer, active]);
    await actor(customer, insert, [customer, active]);
    await actor(other, insert, [other, active]);
    assert.equal(
      (await actor(customer, "select * from public.favorites")).rows.length,
      1,
    );
    assert.equal(
      (await actor(other, "select * from public.favorites")).rows[0].user_id,
      other,
    );
    await assert.rejects(actor(customer, insert, [other, active]), {
      code: "42501",
    });
    await assert.rejects(actor(customer, insert, [customer, inactive]), {
      code: "42501",
    });
    await assert.rejects(actor(admin, insert, [admin, active]), {
      code: "42501",
    });
    await assert.rejects(
      actor(customer, "update public.favorites set user_id=$1", [other]),
      { code: "42501" },
    );
    assert.equal(
      (
        await actor(
          other,
          "delete from public.favorites where user_id=$1 returning *",
          [customer],
        )
      ).rows.length,
      0,
    );
    await db.exec("set role anon");
    await assert.rejects(db.query("select * from public.favorites"), {
      code: "42501",
    });
    await assert.rejects(db.query(insert, [customer, active]), {
      code: "42501",
    });
    await db.exec("reset role");
    await actor(
      admin,
      "select public.cms_block_customer($1,true,'Test block')",
      [customer],
    );
    assert.equal(
      (await actor(customer, "select * from public.favorites")).rows.length,
      0,
    );
    await assert.rejects(actor(customer, insert, [customer, active]), {
      code: "42501",
    });
    assert.equal(
      (await actor(customer, "delete from public.favorites returning *")).rows
        .length,
      0,
    );
    await actor(admin, "select public.cms_block_customer($1,false,'')", [
      customer,
    ]);
    assert.equal(
      (
        await actor(
          customer,
          "delete from public.favorites where product_id=$1 returning *",
          [active],
        )
      ).rows.length,
      1,
    );
    assert.equal(
      (await actor(customer, "delete from public.favorites returning *")).rows
        .length,
      0,
    );
    assert.equal(
      (await actor(other, "select * from public.favorites")).rows.length,
      1,
    );
  } finally {
    await db.close();
  }
});
