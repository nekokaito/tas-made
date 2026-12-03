import assert from "node:assert/strict";
import { test } from "node:test";
import { createDatabase } from "./cms-db.mjs";

test("reels enforce publishing, admin access, ordering and product integrity", async () => {
  const db = await createDatabase();
  try {
    const admin = "00000000-0000-4000-8000-000000000001";
    const customer = "00000000-0000-4000-8000-000000000002";
    const product = "00000000-0000-4000-8000-000000000003";
    const draftUrl = "https://www.instagram.com/reel/Draft/";
    const publicUrl = "https://www.instagram.com/reel/Published/";
    const expired = Math.floor(Date.now() / 1000) - 604801;
    const select =
      "select instagram_url from public.reels order by created_at desc, id";
    const insert =
      "insert into public.reels(instagram_url, product_id, display_order, is_published) values($1,$2,$3,$4) returning id";

    const actor = (id, sql, values = [], expiredSession = false) =>
      db.transaction(async (tx) => {
        await tx.exec(
          id ? "set local role authenticated" : "set local role anon",
        );
        if (id)
          await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [
            id,
          ]);
        if (expiredSession)
          await tx.query("select set_config('request.jwt.claims',$1,true)", [
            JSON.stringify({ amr: [{ timestamp: expired }] }),
          ]);
        return tx.query(sql, values);
      });

    await db.query(
      "insert into auth.users(id,email) values ($1,'admin@example.invalid'), ($2,'customer@example.invalid')",
      [admin, customer],
    );
    await db.query(
      "insert into public.admins(id,name,email) values($1,'Admin','ignored')",
      [admin],
    );
    await db.query(
      "insert into public.users(id,name,email) values($1,'Customer','ignored')",
      [customer],
    );
    await db.query(
      `with category as (insert into public.categories(name,slug) values('Cats','cats') returning id)
      insert into public.products(id,category_id,created_by,name,slug,image_url,image_public_id,price)
      select $1, category.id, $2, 'Cat','cat','https://example.invalid/cat.png','cat',100 from category`,
      [product, admin],
    );

    const draft = (await actor(admin, insert, [draftUrl, product, 1, false]))
      .rows[0].id;
    const published = (await actor(admin, insert, [publicUrl, null, 4, true]))
      .rows[0].id;
    await db.query(
      "update public.reels set created_at = now() - interval '1 day' where id=$1",
      [draft],
    );
    const visible = async (id, expiredSession = false) =>
      (await actor(id, select, [], expiredSession)).rows.map(
        (row) => row.instagram_url,
      );
    assert.deepEqual(await visible(null), [publicUrl]);
    assert.deepEqual(await visible(customer), [publicUrl]);
    assert.deepEqual(await visible(admin, true), [publicUrl]);
    assert.deepEqual(await visible(admin), [publicUrl, draftUrl]);

    for (const id of [null, customer, admin]) {
      const expiredSession = id === admin;
      await assert.rejects(
        actor(id, insert, [draftUrl, null, 0, false], expiredSession),
        { code: "42501" },
      );
    }
    for (const [id, expiredSession] of [
      [customer, false],
      [admin, true],
    ]) {
      const update = await actor(
        id,
        "update public.reels set is_published=false where id=$1 returning id",
        [published],
        expiredSession,
      );
      const deletion = await actor(
        id,
        "delete from public.reels where id=$1 returning id",
        [published],
        expiredSession,
      );
      assert.deepEqual(update.rows, []);
      assert.deepEqual(deletion.rows, []);
    }
    await assert.rejects(actor(null, "delete from public.reels"), {
      code: "42501",
    });
    await assert.rejects(actor(admin, insert, [draftUrl, null, 0, true]), {
      code: "23505",
    });
    await assert.rejects(
      actor(admin, insert, [publicUrl + "?igsh=test", null, 0, true]),
      { code: "23514" },
    );
    await assert.rejects(
      actor(admin, insert, [
        "https://www.instagram.com/reel/Missing/",
        admin,
        0,
        true,
      ]),
      { code: "23503" },
    );

    const revised = await actor(
      admin,
      "update public.reels set is_published=true where id=$1 returning updated_at > created_at as touched",
      [draft],
    );
    assert.deepEqual(revised.rows, [{ touched: true }]);
    assert.deepEqual(await visible(null), [publicUrl, draftUrl]);
    await actor(
      admin,
      "update public.reels set is_published=false where id=$1",
      [published],
    );
    assert.deepEqual(await visible(null), [draftUrl]);
    await db.query("delete from public.products where id=$1", [product]);
    assert.deepEqual(
      (await actor(null, "select product_id from public.reels")).rows,
      [{ product_id: null }],
    );
    assert.deepEqual(
      (
        await actor(
          admin,
          "delete from public.reels where id=$1 returning id",
          [draft],
        )
      ).rows,
      [{ id: draft }],
    );
    assert.deepEqual(await visible(null), []);
  } finally {
    await db.close();
  }
});
