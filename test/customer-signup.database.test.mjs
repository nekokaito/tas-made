import { test } from "node:test";
import assert from "node:assert/strict";
import { createDatabase } from "./cms-db.mjs";

test("signup provisions customer-only profiles transactionally and denies metadata escalation", async () => {
  const db = await createDatabase();
  const customerId = "00000000-0000-4000-8000-000000000001";
  const adminId = "00000000-0000-4000-8000-000000000002";
  try {
    await db.query(
      "insert into auth.users(id,email,raw_user_meta_data) values($1,'customer@example.invalid',$2::jsonb)",
      [
        customerId,
        JSON.stringify({
          customer_signup: true,
          name: "  Customer  ",
          phone: "01700000000",
          role: "admin",
          is_blocked: true,
          email: "spoof@example.invalid",
        }),
      ],
    );
    const profile = (
      await db.query("select * from public.users where id=$1", [customerId])
    ).rows[0];
    assert.equal(profile.name, "Customer");
    assert.equal(profile.email, "customer@example.invalid");
    assert.equal(profile.is_blocked, false);
    assert.equal(
      (await db.query("select * from public.admins where id=$1", [customerId]))
        .rows.length,
      0,
    );
    await assert.rejects(
      db.query(
        "insert into public.admins(id,name,email) values($1,'Escalate','')",
        [customerId],
      ),
      { code: "23514" },
    );
    await db.query(
      "insert into auth.users(id,email) values($1,'admin@example.invalid')",
      [adminId],
    );
    await db.query(
      "insert into public.admins(id,name,email) values($1,'Admin','')",
      [adminId],
    );
    // Editable metadata after signup never creates or changes account memberships.
    await db.query(
      "update auth.users set raw_user_meta_data=$2::jsonb where id=$1",
      [
        adminId,
        JSON.stringify({ customer_signup: true, name: "Admin as customer" }),
      ],
    );
    assert.equal(
      (await db.query("select * from public.users where id=$1", [adminId])).rows
        .length,
      0,
    );
    await assert.rejects(
      db.query(
        "insert into auth.users(id,email,raw_user_meta_data) values(gen_random_uuid(),'bad@example.invalid',$1::jsonb)",
        [JSON.stringify({ customer_signup: true, name: " " })],
      ),
      { code: "23514" },
    );
    assert.equal(
      (
        await db.query(
          "select id from auth.users where email='bad@example.invalid'",
        )
      ).rows.length,
      0,
    );
    await assert.rejects(
      db.transaction(async (tx) => {
        await tx.exec("set local role authenticated");
        await tx.query("select private.provision_customer_signup()");
      }),
      { code: "42501" },
    );
    const readOwn = async () =>
      db.transaction(async (tx) => {
        await tx.exec("set local role authenticated");
        await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [
          customerId,
        ]);
        return tx.query("select id from public.users where id=$1", [
          customerId,
        ]);
      });
    assert.equal((await readOwn()).rows.length, 1);
    await assert.rejects(
      db.query(
        "insert into auth.users(id,email,raw_user_meta_data) values(gen_random_uuid(),'no-phone@example.invalid',$1::jsonb)",
        [JSON.stringify({ customer_signup: true, name: "No phone" })],
      ),
      { code: "23514" },
    );
    const photoId = `tasmade/users/${customerId}/00000000-0000-4000-8000-000000000003`;
    const savePhoto = (actorId, photo, expected) =>
      db.transaction(async (tx) => {
        await tx.exec("set local role authenticated");
        await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [
          actorId,
        ]);
        return tx.query(
          "select public.customer_save_photo('https://res.cloudinary.com/demo/image/upload/avatar.webp',$1,$2) old_photo",
          [photo, expected],
        );
      });
    const timestamp = async () =>
      (
        await db.query(
          "select updated_at::text expected from public.users where id=$1",
          [customerId],
        )
      ).rows[0].expected;
    await assert.rejects(savePhoto(adminId, photoId, await timestamp()), {
      code: "42501",
    });
    await assert.rejects(
      savePhoto(
        customerId,
        photoId.replace(customerId, adminId),
        await timestamp(),
      ),
      { code: "23514" },
    );
    await assert.rejects(
      savePhoto(customerId, photoId, "2000-01-01T00:00:00Z"),
      { code: "40001" },
    );
    assert.equal(
      (await savePhoto(customerId, photoId, await timestamp())).rows[0]
        .old_photo,
      null,
    );
    assert.equal(
      (
        await db.query("select image_public_id from public.users where id=$1", [
          customerId,
        ])
      ).rows[0].image_public_id,
      photoId,
    );
    const nextPhoto = `tasmade/users/${customerId}/00000000-0000-4000-8000-000000000004`;
    assert.equal(
      (await savePhoto(customerId, nextPhoto, await timestamp())).rows[0]
        .old_photo,
      photoId,
    );
    await db.query(
      "update public.users set is_blocked=true,block_reason='Test',blocked_by=$2,blocked_at=now() where id=$1",
      [customerId, adminId],
    );
    assert.equal((await readOwn()).rows.length, 0);
    await assert.rejects(savePhoto(customerId, photoId, await timestamp()), {
      code: "42501",
    });
  } finally {
    await db.close();
  }
});
