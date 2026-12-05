import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { createDatabase } from "./cms-db.mjs";

const admin = "00000000-0000-4000-8000-000000000001";
const customer = "00000000-0000-4000-8000-000000000002";
const browser = "00000000-0000-4000-8000-000000000003";
const returningBrowser = "00000000-0000-4000-8000-000000000004";
const abandonedBrowser = "00000000-0000-4000-8000-000000000005";
const readCount = "select public.cms_live_visitor_count() as count";
const record = "select public.record_storefront_presence($1)";
const recordPage = "select public.record_storefront_page_view($1,$2,$3)";
const readTraffic =
  "select public.cms_dashboard(now() - interval '1 day', now() + interval '1 minute') as metrics";
let db;

before(async () => {
  db = await createDatabase();
  await db.query(
    "insert into auth.users(id,email) values($1,'admin@example.invalid'),($2,'customer@example.invalid')",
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
});

after(async () => {
  await db?.close();
});

function asVisitor(sql, params = []) {
  return db.transaction(async (tx) => {
    await tx.exec("set local role anon");
    return tx.query(sql, params);
  });
}

function asAccount(id, sql, sessionAgeSeconds = 0) {
  return db.transaction(async (tx) => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [id]);
    if (sessionAgeSeconds) {
      await tx.query(
        "select set_config('request.jwt.claims', jsonb_build_object('amr', jsonb_build_array(jsonb_build_object('timestamp', floor(extract(epoch from now())) - $1::integer)))::text, true)",
        [sessionAgeSeconds],
      );
    }
    return tx.query(sql);
  });
}

test("only an admin with an active session can read the count; browsers cannot read or write raw rows", async () => {
  await assert.rejects(asVisitor(readCount), { code: "42501" });
  await assert.rejects(asAccount(customer, readCount), { code: "42501" });
  await assert.rejects(asAccount(admin, readCount, 604800), { code: "42501" });
  await assert.rejects(
    asVisitor("select * from private.live_visitor_sessions"),
    { code: "42501" },
  );
  await assert.rejects(
    asVisitor("insert into private.live_visitor_sessions values ($1, now())", [
      browser,
    ]),
    { code: "42501" },
  );
  await assert.rejects(asVisitor(record, [null]), { code: "22023" });
  assert.equal((await asAccount(admin, readCount)).rows[0].count, 0);
});

test("heartbeats deduplicate a browser, refresh returning sessions and expire inactive ones", async () => {
  await db.query(
    "insert into private.live_visitor_sessions values ($1, now() - interval '50 seconds'), ($2, now() - interval '6 minutes')",
    [returningBrowser, abandonedBrowser],
  );
  assert.equal((await asAccount(admin, readCount)).rows[0].count, 0);

  await asVisitor(record, [browser]);
  const sessionTime = () =>
    db.query(
      "select last_seen_at::text from private.live_visitor_sessions where session_id = $1",
      [browser],
    );
  const firstSeen = await sessionTime();
  await asVisitor(record, [browser]);
  assert.deepEqual((await sessionTime()).rows, firstSeen.rows);
  assert.equal((await asAccount(admin, readCount)).rows[0].count, 1);

  await asVisitor(record, [returningBrowser]);
  assert.equal((await asAccount(admin, readCount)).rows[0].count, 2);
  const { rows } = await db.query(
    "select session_id from private.live_visitor_sessions order by session_id",
  );
  assert.deepEqual(
    rows.map(({ session_id }) => session_id),
    [browser, returningBrowser],
  );
});

test("CMS historical traffic counts distinct recorded views and browser sessions in the selected period", async () => {
  const firstView = randomUUID();
  await asVisitor(recordPage, [browser, firstView, "/"]);
  await asVisitor(recordPage, [browser, firstView, "/"]);
  await asVisitor(record, [browser]);
  await asVisitor(recordPage, [browser, randomUUID(), "/products"]);
  await asVisitor(recordPage, [returningBrowser, randomUUID(), "/products"]);
  await db.query(
    "insert into public.visitors(session_id, page_path, visited_at) values ($1, '/', now() - interval '2 days')",
    [randomUUID()],
  );

  const metrics = async () =>
    (await asAccount(admin, readTraffic)).rows[0].metrics;
  assert.equal((await metrics()).page_views, 3);
  assert.equal((await metrics()).sessions, 2);
  assert.equal(
    (
      await db.query(
        "select count(*) from public.visitors where user_id is not null",
      )
    ).rows[0].count,
    0,
  );

  await db.query(
    "update private.storefront_analytics_sessions set last_view_at = now() - interval '31 minutes' where browser_id = $1",
    [browser],
  );
  await asVisitor(recordPage, [browser, randomUUID(), "/reels"]);
  const afterReturn = await metrics();
  assert.equal(afterReturn.page_views, 4);
  assert.equal(afterReturn.sessions, 3);
});

test("historical analytics rejects private and malformed paths, and restricts raw records and totals", async () => {
  for (const path of [
    "/cms",
    "/cms/analytics",
    "/API/catalog",
    "/auth/callback",
    "/login?email=x",
    "/reels#video",
    "//external",
    "/" + "a".repeat(240),
  ]) {
    await assert.rejects(asVisitor(recordPage, [browser, randomUUID(), path]), {
      code: "22023",
    });
  }
  await assert.rejects(asVisitor("select * from public.visitors"), {
    code: "42501",
  });
  await assert.rejects(
    asVisitor(
      "insert into public.visitors(session_id, page_path) values ('any', '/')",
    ),
    { code: "42501" },
  );
  assert.deepEqual(
    (await asAccount(customer, "select * from public.visitors")).rows,
    [],
  );
  await assert.rejects(asAccount(customer, readTraffic), { code: "42501" });
});

test("the database caps beacon volume per browser and accepts views after its window resets", async () => {
  const busyBrowser = randomUUID();
  await asVisitor(
    "select public.record_storefront_page_view($1, gen_random_uuid(), '/') from generate_series(1, 62)",
    [busyBrowser],
  );
  const sessionViews = async () =>
    (
      await db.query(
        "select count(*) from public.visitors where session_id = (select session_id::text from private.storefront_analytics_sessions where browser_id = $1)",
        [busyBrowser],
      )
    ).rows[0].count;
  assert.equal(await sessionViews(), 60);
  await db.query(
    "update private.storefront_analytics_sessions set window_started_at = now() - interval '61 seconds' where browser_id = $1",
    [busyBrowser],
  );
  await asVisitor(recordPage, [busyBrowser, randomUUID(), "/"]);
  assert.equal(await sessionViews(), 61);
});
