import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir } from "node:fs/promises";

// A fresh, in-memory PostgreSQL instance. No .env files or remote credentials.
export async function createDatabase({ through } = {}) {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb not null default '{}'::jsonb);
    create function auth.uid() returns uuid language sql stable as
      $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema auth, public to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
  `);
  const directory = new URL("../supabase/migrations/", import.meta.url);
  for (const file of (await readdir(directory))
    .filter((name) => name.endsWith(".sql") && (!through || name <= through))
    .sort()) {
    await db.exec(await readFile(new URL(file, directory), "utf8"));
  }
  return db;
}
