import { test } from "node:test";
import assert from "node:assert/strict";
import { createDatabase } from "./cms-db.mjs";

test("signup detects existing emails and only restores the verified account owner's missing profile", async () => {
  const db = await createDatabase();
  const registration = {
    customer_signup: true,
    name: "  Recovered customer  ",
    phone: "01700000000",
    role: "admin",
  };
  const addIdentity = async (email, confirmed, metadata = registration) => {
    const {
      rows: [identity],
    } = await db.query(
      "insert into auth.users(id,email,email_confirmed_at) values(gen_random_uuid(),$1,case when $2::boolean then now() end) returning id",
      [email, confirmed],
    );
    // Model an Auth identity saved before the customer profile was provisioned.
    await db.query("update auth.users set raw_user_meta_data=$2 where id=$1", [
      identity.id,
      metadata,
    ]);
    return identity.id;
  };
  const lookup = (email) =>
    db.transaction(async (tx) => {
      await tx.exec("set local role anon");
      const { rows } = await tx.query(
        "select public.customer_signup_email_exists($1) as registered",
        [email],
      );
      return rows[0].registered;
    });
  const restore = (id, expired = false) =>
    db.transaction(async (tx) => {
      await tx.exec("set local role authenticated");
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [
        id,
      ]);
      if (expired)
        await tx.query("select set_config('request.jwt.claims',$1,true)", [
          JSON.stringify({
            amr: [{ timestamp: Math.floor(Date.now() / 1000) - 604_900 }],
          }),
        ]);
      const { rows } = await tx.query(
        "select public.customer_restore_signup_profile() as restored",
      );
      return rows[0].restored;
    });

  try {
    const id = await addIdentity("recover@example.invalid", true);
    assert.equal(await lookup(" recover@example.invalid "), false);
    assert.equal(await restore(id, true), false);
    assert.equal(await restore(id), true);
    assert.equal(await restore(id), true);
    assert.equal(await lookup(" RECOVER@EXAMPLE.INVALID "), true);
    const { rows } = await db.query(
      "select id,name,phone from public.users where id=$1",
      [id],
    );
    assert.deepEqual(rows, [
      { id, name: "Recovered customer", phone: "01700000000" },
    ]);

    const admin = await addIdentity("admin@example.invalid", true);
    await db.query(
      "insert into public.admins(id,name,email) values($1,'Admin','')",
      [admin],
    );
    assert.equal(await lookup("admin@example.invalid"), false);
    assert.equal(await restore(admin), false);
    assert.equal(
      await restore(await addIdentity("unverified@example.invalid", false)),
      false,
    );
    assert.equal(
      await restore(await addIdentity("unmarked@example.invalid", true, {})),
      false,
    );
    assert.equal(
      await restore(
        await addIdentity("invalid@example.invalid", true, {
          ...registration,
          phone: "",
        }),
      ),
      false,
    );
    assert.equal(
      await restore(await addIdentity("RECOVER@EXAMPLE.INVALID", true)),
      false,
    );
    await db.query(
      "update public.users set is_blocked=true,block_reason='Test',blocked_by=$2,blocked_at=now() where id=$1",
      [id, admin],
    );
    assert.equal(await restore(id), false);
    assert.equal(await lookup("recover@example.invalid"), true);
    await assert.rejects(
      db.transaction(async (tx) => {
        await tx.exec("set local role anon");
        await tx.query("select public.customer_restore_signup_profile()");
      }),
      { code: "42501" },
    );
  } finally {
    await db.close();
  }
});

test("verified Google identities provision customer profiles without changing existing accounts", async () => {
  const db = await createDatabase();
  const addAccount = async (email) =>
    (
      await db.query(
        "insert into auth.users(id,email) values(gen_random_uuid(),$1) returning id",
        [email],
      )
    ).rows[0].id;
  const addIdentity = (id, email, metadata = {}, provider = "google") =>
    db.query(
      "insert into auth.identities(user_id,provider,identity_data) values($1,$2,$3)",
      [
        id,
        provider,
        {
          name: "  Google Customer  ",
          email,
          email_verified: true,
          ...metadata,
        },
      ],
    );
  const findProfile = async (id) =>
    (
      await db.query(
        "select name,email,phone,is_blocked from public.users where id=$1",
        [id],
      )
    ).rows[0];

  try {
    const email = "google@example.invalid";
    const customer = await addAccount(email);
    await addIdentity(customer, email.toUpperCase());
    assert.deepEqual(await findProfile(customer), {
      name: "Google Customer",
      email,
      phone: null,
      is_blocked: false,
    });
    const adminEmail = "admin@example.invalid";
    const admin = await addAccount(adminEmail);
    await db.query(
      "insert into public.admins(id,name,email) values($1,'Admin','')",
      [admin],
    );
    await assert.rejects(addIdentity(admin, adminEmail), { code: "42501" });
    assert.equal(await findProfile(admin), undefined);

    await db.query(
      "update public.users set name='Existing',phone='01700000000',is_blocked=true,block_reason='Test',blocked_by=$2,blocked_at=now() where id=$1",
      [customer, admin],
    );
    await addIdentity(customer, email, { name: "Updated Google name" });
    assert.deepEqual(await findProfile(customer), {
      name: "Existing",
      email,
      phone: "01700000000",
      is_blocked: true,
    });

    const otherEmail = "unverified@example.invalid";
    const other = await addAccount(otherEmail);
    await assert.rejects(
      addIdentity(other, otherEmail, { email_verified: false }),
      { code: "23514" },
    );
    await assert.rejects(addIdentity(other, email), { code: "23514" });
    await addIdentity(other, otherEmail, {}, "github");
    assert.equal(await findProfile(other), undefined);
    await assert.rejects(
      db.transaction(async (tx) => {
        await tx.exec("set local role authenticated");
        await tx.query("select private.provision_google_customer()");
      }),
      { code: "42501" },
    );
  } finally {
    await db.close();
  }
});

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
