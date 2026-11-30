import { expect, mock, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import {
  sessionExpiresAt,
  SESSION_MAX_AGE_SECONDS,
} from "../lib/auth/session-policy";
import { resetSessionCache } from "../lib/auth/session-cache";
mock.module("server-only", () => ({}));
const { requireSession } = await import("../lib/auth/session");

const startedAt = 1_800_000_000;
const deadline = (startedAt + SESSION_MAX_AGE_SECONDS) * 1000;

test("expiry is exactly seven days from authentication, independent of refresh time", () => {
  const claims = { amr: [{ timestamp: startedAt }], iat: startedAt + 500_000 };
  expect(sessionExpiresAt(claims, deadline - 1)).toBe(deadline);
  expect(sessionExpiresAt(claims, deadline)).toBe(deadline);
  expect(
    sessionExpiresAt(
      { amr: [{ timestamp: startedAt + 5 }, { timestamp: startedAt }] },
      deadline,
    ),
  ).toBe(deadline);
});

test("missing, malformed and future authentication timestamps fail closed", () => {
  for (const amr of [
    undefined,
    [],
    {},
    [{ timestamp: "123" }],
    [{ timestamp: -1 }],
    [{ timestamp: Infinity }],
    [{ timestamp: startedAt }, {}],
  ]) {
    expect(sessionExpiresAt({ amr }, deadline)).toBeNull();
  }
  expect(
    sessionExpiresAt({ amr: [{ timestamp: startedAt }] }, startedAt * 1000 - 1),
  ).toBeNull();
});

test("server rejects expired, mismatched and unverifiable identities", async () => {
  const now = Math.floor(Date.now() / 1000);
  const client = (timestamp, sub = "user", error = null) => ({
    auth: {
      getClaims: async () => ({
        data: { claims: { sub, amr: [{ timestamp }] } },
        error,
      }),
    },
  });
  expect(await requireSession(client(now), "user")).toBe(
    (now + SESSION_MAX_AGE_SECONDS) * 1000,
  );
  for (const input of [
    client(now - SESSION_MAX_AGE_SECONDS),
    client(now, "other"),
    client(now, "user", { status: 401 }),
  ]) {
    await expect(requireSession(input, "user")).rejects.toMatchObject({
      status: 401,
    });
  }
  await expect(
    requireSession(client(now, "user", { status: 503 }), "user"),
  ).rejects.toMatchObject({ status: 503 });
  await expect(
    requireSession(client(now, "user", { status: 429 }), "user"),
  ).rejects.toMatchObject({ status: 429 });
  await expect(
    requireSession(client(now, "user", { status: 408 }), "user"),
  ).rejects.toMatchObject({ status: 503 });
});

test("account changes clear private caches and cancel stale requests while retaining public data", async () => {
  const cache = new QueryClient();
  cache.setQueryData(["customer", "session"], { customer: { id: "old" } });
  cache.setQueryData(["customer", "favorites", "old"], ["private"]);
  cache.setQueryData(["cms", "orders"], ["private"]);
  cache.setQueryData(["catalog"], ["public"]);
  let finish;
  const pending = cache
    .fetchQuery({
      queryKey: ["customer", "photo"],
      queryFn: () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    })
    .catch(() => undefined);
  resetSessionCache(cache);
  finish("stale");
  await pending;
  expect(cache.getQueryData(["customer", "session"])).toBeUndefined();
  expect(cache.getQueryData(["customer", "favorites", "old"])).toBeUndefined();
  expect(cache.getQueryData(["cms", "orders"])).toEqual(["private"]);
  expect(cache.getQueryData(["customer", "photo"])).toBeUndefined();
  expect(cache.getQueryData(["catalog"])).toEqual(["public"]);
  cache.clear();
});

test("CMS logout clears only CMS queries and keeps the customer session", () => {
  const cache = new QueryClient();
  cache.setQueryData(["customer", "session"], { customer: { id: "customer" } });
  cache.setQueryData(["customer", "custom-orders", "customer"], ["request"]);
  cache.setQueryData(["cms", "session"], { admin: { id: "admin" } });
  cache.setQueryData(["cms", "orders"], ["order"]);
  resetSessionCache(cache, "cms");
  expect(cache.getQueryData(["cms", "session"])).toBeUndefined();
  expect(cache.getQueryData(["cms", "orders"])).toBeUndefined();
  expect(cache.getQueryData(["customer", "session"])).toEqual({
    customer: { id: "customer" },
  });
  expect(cache.getQueryData(["customer", "custom-orders", "customer"])).toEqual(
    ["request"],
  );
  cache.clear();
});
