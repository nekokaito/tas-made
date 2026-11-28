This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## CMS

Open `/cms` (or `/cms/login`). The CMS keeps the existing branding and uses
Supabase Auth, PostgreSQL, RLS, and Cloudinary. It includes products, categories,
customer blocking, custom quotations, orders, payment verification, receiving
accounts, persisted notification history, an admin profile, and dashboard analytics.
There is no public admin registration or shared `CMS_PASSWORD` login.

### First setup

1. Install dependencies with `bun install` and configure `.env.local` using
   `.env.example`. No service-role key is needed.
2. Review the versioned SQL in `supabase/migrations` against your existing
   database, then apply the migrations in filename order using your trusted
   Supabase migration process. These are initial-schema migrations, not a merge
   into unknown existing tables. The implementation does not apply remote migrations.
3. Create an email/password identity through trusted Supabase Auth administration.
   Provision its `public.admins` profile with trusted SQL (see below). An identity
   already in `public.users` cannot also become an admin. Public metadata never
   assigns admin access.
4. Restart `bun dev`, sign in at `/cms/login`, create a category, then add products.

Example **trusted provisioning**, after creating the Auth identity (replace the
email and name before running; never expose this as a public endpoint):

```sql
begin;
do $$
declare identity_id uuid;
begin
  select id into identity_id from auth.users
    where email = 'replace-with-admin-email@example.com' for update;
  if identity_id is null then raise exception 'Create the Auth identity first'; end if;
  insert into public.admins(id, name, email)
    values(identity_id, 'Your admin name', ''); -- trigger copies the Auth email
end;
$$;
commit;
```

### Behavior and boundaries

- Products have one public image, integer stock, BDT prices, categories, tags,
  bestseller and active flags. Existing slugs are preserved. Uncheck **Active
  product** to archive; the CMS never deletes product/order history. Edits use
  a saved timestamp to reject stale changes. Used categories cannot be deleted.
- Uploads accept JPEG/PNG/WebP up to 4 MiB, are authorized on the server, and are
  decoded by Cloudinary. Product changes keep the previous image until the database
  commit. Unreferenced generated assets are cleaned up afterward; failures log a
  public product asset ID for an operator to retry after checking database references.
  An uncertain database response preserves media instead of risking a referenced image.
- Only pending requests can be quoted/rejected. The customer must accept a quote;
  the CMS cannot accept or order on their behalf. Private reference images are
  served through an authorized endpoint with a 60-second download URL. Reference
  uploads must use Cloudinary `type: authenticated`; public uploads are not private.
- Verify payments only after checking actual provider history. The database locks
  the order/payment, requires a full matching amount, prevents duplicate verified
  transactions and receipts, and creates notifications in the same transaction.
  Payment verification does not automatically complete an order. Receiving account
  identifiers are immutable; deactivate/create an account to change them.
- Only pending orders can close. Completion requires full verified payment;
  failure requires a reason. Order failure releases regular stock once **only if**
  `stock_deducted` was recorded by checkout in the same transaction as deduction.
  Imported/unintegrated orders default to no recorded deduction. Paid unsuccessful
  orders are surfaced for manual resolution; no refund, expiry, or reopening policy
  is invented.
- Management counts are current totals. Page views, distinct session IDs, and
  verified gross receipts use the selected Asia/Dhaka calendar dates (inclusive),
  defaulting to 30 days. Session counts are approximate and receipts are not net revenue.

The customer storefront is deliberately unchanged. It still reads the legacy
numeric-ID catalog in `test/product.ts` / `data/products.json`; CMS products use
Supabase UUIDs and do **not** update that legacy catalog. Customer signup, quote
acceptance, carts/checkout, payment submission, storefront visitor ingestion, and
Realtime delivery must be integrated separately. Until then, customer writes to
the new tables are denied by default. The CMS reads real records, never demo metrics.
Future website assets are not implemented.

### Local verification

```bash
bun run db:types   # generate types from migrations applied to an in-memory database
bun run test:cms   # validation, mocked media failures, local PostgreSQL/RLS rules
bun run lint
bun run build
```

`types/database.ts` is generated from the locally applied migrations, including
foreign keys and function signatures. The deployed schema has not been queried;
reconcile migrations before using these types with an existing database.

The HTTP integration suite uses synthetic accounts and a local Auth/Data API stub.
Build with its local configuration first, then run it (ports 3011 and 54329 must be free):

```powershell
$env:NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54329'
$env:NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_local_test_only'
bun run build
bun run test:cms:http
Remove-Item Env:NEXT_PUBLIC_SUPABASE_URL
Remove-Item Env:NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
```

Rebuild with your deployment configuration afterward. Local tests do not contact
Supabase/Cloudinary accounts. PGlite checks SQL behavior but does not validate
multi-connection PostgreSQL lock contention; test concurrency in isolated staging
before production. Real uploads/private downloads and browser layout also need
verification in your configured environment.

## Getting Started

### Supabase and Cloudinary

Use `.env.example` as a reference for your root `.env.local`. Keep real
credentials in `.env.local`, which is ignored by Git, and restart the dev server
after changing them. Set the same variables in your hosting environment before
building; `NEXT_PUBLIC_` values are bundled at build time.

- Browser components: import `createClient` from `@/lib/supabase/client`.
- Server Components, Server Actions, and Route Handlers: import `createClient`
  from `@/lib/supabase/server` and call `await createClient()` per request.
- `proxy.ts` refreshes existing Supabase session cookies. It does not add login
  screens or require authentication. Both clients use the publishable key and
  respect Row Level Security; configure table policies when adding database data.
- Server-side Cloudinary code: import `getCloudinary` from `@/lib/cloudinary`
  and call `getCloudinary()` to access the SDK. A complete set of cloud name,
  API key, and API secret takes precedence over `CLOUDINARY_URL`; otherwise the
  SDK reads `CLOUDINARY_URL`. Keep both formats consistent if supplying both.
- Client-side `next-cloudinary` components read
  `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`. Never expose `CLOUDINARY_API_SECRET` or
  `CLOUDINARY_URL` with a `NEXT_PUBLIC_` prefix.

The CMS uses these SDKs. The storefront remains on its existing catalog until a
separate integration migrates its data contract.

References: [Supabase SSR setup](https://supabase.com/docs/guides/auth/server-side/creating-a-client)
and [Cloudinary Node.js configuration](https://cloudinary.com/documentation/node_integration).

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
