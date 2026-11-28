This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## CMS

Open `/cms` (or `/cms/login`). The CMS keeps the existing branding and uses
Supabase Auth, PostgreSQL, RLS, and Cloudinary. It includes products, categories,
customer blocking, custom quotations, orders, payment verification, receiving
accounts, persisted notification history, an admin profile, and dashboard analytics.
There is no public admin registration or shared `CMS_PASSWORD` login.

## Customer accounts

Customer pages are `/login`, `/signup`, and `/profile`. The header and mobile
account links open `/profile`, which redirects guests to login. The pages use the
storefront's pink/lavender palette, Loubag typography and existing crochet imagery.
Phone numbers are required during registration. Both auth pages have GSAP entrance
and decorative animations that respect `prefers-reduced-motion`.

Signed-in customers can upload/replace a profile photo on `/profile`, with a local
preview and upload/error states. `/api/auth/photo` accepts JPEG, PNG and WebP up to
4 MiB, checks image signatures, and uses authenticated server uploads to Cloudinary.
The photo is cropped to 512×512. The previous photo stays until the database save
succeeds; owned orphan assets are cleaned up safely and cleanup failures logged
for retry. Blocked customers/admins cannot use this customer upload endpoint.
Apply `20261128130000_customer_photo_phone.sql` after the signup migration to
require phone numbers in new registrations and enable restricted self-service
photo updates. Existing customer records are preserved. No remote migration or
Cloudinary upload is performed by local tests.

- `/api/auth/signup` validates registration details and calls Supabase Auth.
  Passwords are handled by Supabase, never stored in application profile tables.
- `/api/auth/session` handles customer login, current-account reads and logout.
  Server checks and existing RLS require a customer profile and reject blocked
  customers and admin identities at the customer portal.
- `/auth/callback` exchanges a confirmation code or email token for a cookie
  session, verifies customer membership and redirects to `/profile`.

Before using customer registration:

1. Review and apply `20261128120000_customer_signup.sql` after the existing
   migrations. It creates a customer profile transactionally for new Auth users
   registered with the customer-signup marker. It never creates admins or trusts
   metadata for roles/blocking. Existing trusted admin provisioning is unchanged.
   This migration has not been applied to a remote database by the implementation.
2. Enable Email/password sign-in and public signups in Supabase Auth. Configure
   your Site URL and allow the exact `/auth/callback` URL for local development
   and production, e.g. `http://localhost:3000/auth/callback` locally.
3. Keep email confirmation enabled for production and configure SMTP/delivery
   as needed. The default confirmation URL supports the PKCE callback. For a
   direct server-verifiable email template, use
   `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email` as the confirmation
   link. The callback accepts this format too. Never put tokens in logs.

See [Supabase email/password authentication](https://supabase.com/docs/guides/auth/passwords)
and [email templates](https://supabase.com/docs/guides/auth/auth-email-templates).
The UI also handles projects with email confirmation disabled by signing the new
customer in immediately. The signup password minimum is 12 characters, with a
72-byte maximum; login accepts existing account passwords. Email provider errors,
rate limits and invalid/expired confirmation links surface as recoverable errors.
Supabase Auth provides provider-side throttling; configure its rate limits and
abuse protections for your deployment. No remote accounts are used by local tests.

`bun run test:auth` runs validation, mocked Auth API and local PostgreSQL/RLS tests.
Actual email delivery and production Auth configuration still require testing in
your configured environment. Existing local-only bags, favorites and custom request
previews are not migrated into customer tables by this authentication feature.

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
  an automatically assigned product code (`TAS-PR001`, `TAS-PR002`, …),
  names up to 28 characters and descriptions up to 124 characters,
  bestseller and active flags. Existing slugs are preserved. Uncheck **Active
  product** to disable it, or use the **Active / Disabled** toggle in the table.
  Disabled products are hidden from the storefront while their images and history
  are preserved. The toggle uses the same update endpoint and database function
  as the product edit form; no additional migration is required. Product DELETE
  requests are rejected. Category deletion remains available for unused categories. Edits use
  a saved timestamp to reject stale changes. Used categories cannot be deleted.
  Migration `20261128080000_product_text_limits.sql` enforces these text limits
  on new/updated rows without truncating existing products. Older products over
  the limits must be shortened when editing; review those rows before validating
  the migration's `NOT VALID` constraints. Apply migrations through your trusted
  process; the app does not apply them automatically.
  Migration `20261128090000_product_codes.sql` assigns codes to existing products
  and uses a database sequence for future products. Codes are unique and immutable,
  continue beyond `TAS-PR999` as `TAS-PR1000`, and may contain gaps after failed
  transactions. The CMS shows/searches these codes as product IDs; UUIDs still
  identify records internally. Storefront links use the code and product name,
  for example `/tas-pr001_billu`; the code resolves the product even if its name
  changes. Legacy `/product/<uuid>` links remain supported. No existing IDs are replaced.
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

The customer storefront reads active CMS products from Supabase through
`/api/catalog`, using anonymous RLS and the public publishable key. Favorites,
bag items and custom request references use CMS UUIDs. Product links use the
public product code and name (e.g. `/tas-pr001_billu`). Categories,
Cloudinary images, prices, descriptions, tags, stock and bestseller flags come
from the CMS; new arrivals show the newest products first. The old demo catalog
has been removed. Existing numeric-ID demo bags/favorites are cleared once when
the browser storage version upgrades, since they cannot be mapped to CMS UUIDs.
Catalog failures display a retry action; an empty CMS displays an empty state.
Catalog fetching is separate from the root layout so a database outage does not
prevent opening the CMS login. Customer signup/login are implemented as described
above. Quote acceptance, carts/checkout, payment submission, storefront visitor ingestion, and
Realtime delivery must be integrated separately. Until then, customer writes to
the new tables are denied by default. The CMS reads real records, never demo metrics.
Future website assets are not implemented.

### Local verification

```bash
bun run db:types   # generate types from migrations applied to an in-memory database
bun run test:cms   # validation, mocked media failures, local PostgreSQL/RLS rules
bun run test:catalog # public catalog against a local Data API stub
bun run test:auth  # customer Auth API and local signup/RLS rules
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

The CMS and storefront catalog use these SDKs. Catalog reads require the product
and category public-read RLS policies from the migrations; archived products are
excluded. Product images support the Cloudinary delivery host `res.cloudinary.com`.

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
