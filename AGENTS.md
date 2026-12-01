# AGENTS.md — Tasmade CMS

## 1. Project scope

Tasmade is a handmade crochet e-commerce platform. This document governs development of the CMS/admin dashboard, not the customer storefront. The CMS manages products, categories, customers, regular orders, custom requests, manual payments, visitor analytics and future website assets.

Admins and customers are separate application account types, with separate profile tables and login portals. Both may use Supabase Auth; an identity must never belong to both account types. Public registration must never create an admin.

## 2. Technology stack

- Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui.
- TanStack Query for client-side server state; Zustand only for client/UI state when needed.
- Supabase PostgreSQL, Auth, RLS and Realtime.
- Cloudinary for images; signed, authorized uploads and server-side deletion.
- Use existing package manager, versions, aliases, design tokens and project conventions. Do not introduce Express, Prisma, MongoDB or another backend without approval.

## 3. Agent working rules

- Inspect the repository, package.json, existing routes, migrations, generated database types and environment variable examples before editing. This document describes the intended design, not proof that it already exists.
- Reuse existing components and utilities. Keep implementations simple; avoid unnecessary component splitting and abstractions. Extract shared security and business logic rather than duplicating it.
- Use strict TypeScript; avoid `any`, hardcoded secrets, fake production data, and silent error handling.
- Do not change the storefront, authentication architecture or database contract outside the requested scope. Do not overwrite user changes or reset the database.
- Use versioned SQL migrations for schema changes. Never run destructive or production migrations without explicit authorization. Do not use remote services or credentials for tests without permission.
- Implement complete loading, empty, error and success states; accessible labels, keyboard navigation and responsive layouts.
- Validate input on the server, not only in forms. Check returned Supabase errors and HTTP status codes.
- Run available lint, typecheck, tests and build commands relevant to the change. Report actual results, remaining issues and files changed; never claim unrun tests passed.
- If an existing implementation conflicts with this document, identify the conflict and avoid silently changing public contracts. For unspecified business policies, use safe defaults only where reversible and document them.

## 4. Suggested CMS routes

Adapt these to the repository's existing routing conventions. If the CMS is a separate Next.js application, equivalent routes without `/admin` are acceptable.

| Route                       | Purpose                                       |
| --------------------------- | --------------------------------------------- |
| `/admin/login`              | Admin authentication                          |
| `/admin`                    | Dashboard overview                            |
| `/admin/products`           | Product list, search and filters              |
| `/admin/products/new`       | Create product                                |
| `/admin/products/[id]/edit` | Edit product                                  |
| `/admin/categories`         | Category management                           |
| `/admin/orders`             | Order list                                    |
| `/admin/orders/[id]`        | Order details and status updates              |
| `/admin/custom-orders`      | Custom request queue                          |
| `/admin/custom-orders/[id]` | Review, quote or reject request               |
| `/admin/payments`           | Manual payment verification                   |
| `/admin/payment-methods`    | Receiving account management                  |
| `/admin/users`              | Registered customer list                      |
| `/admin/users/[id]`         | Customer details, block/unblock               |
| `/admin/analytics`          | Visitor analytics                             |
| `/admin/profile`            | Admin profile                                 |
| `/admin/assets`             | Future feature; do not build unless requested |

Suggested organization: `app/admin`, `app/api`, `lib/supabase`, `lib/cloudinary.ts`, `lib/auth`, `hooks`, `types`, `components`, `supabase/migrations`. Adapt rather than reorganizing the entire repository.

## 5. Environment variables

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

Use `.env.local` locally and configure secrets in the deployment environment. Commit only placeholder examples. Never expose Cloudinary API secrets or Supabase secret/service-role keys to browser code. Prefer authenticated Supabase clients with RLS; privileged keys are not a shortcut around authorization. Mark secret-bearing modules server-only.

## 6. Authentication and authorization

- Use the existing Supabase SSR browser/server clients and session refresh mechanism appropriate to the installed Next.js version.
- Verify the authenticated identity on the server and check that its ID exists in `public.admins`. Do not authorize based on client state, email strings or editable user metadata.
- Protect admin layouts for navigation UX, and independently authorize every sensitive API route, Server Action and database operation. Return 401 for unauthenticated requests and 403 for unauthorized requests.
- Admin provisioning is a trusted operational task, never a public registration endpoint. Enforce mutually exclusive membership in `users` and `admins` through trusted transactional provisioning and database safeguards.
- Enable RLS on all exposed application tables. Grant only necessary privileges. Do not allow customers to modify blocking fields, admin membership, quotes, order statuses, payment verification or analytics.
- Blocked customers cannot access protected customer operations, even with an existing session. Public product browsing remains allowed. Admins may unblock customers.
- Customer-specific data and reference images must be accessible only to the owning customer (subject to blocking rules) and authorized admins.
- Avoid broadly executable SECURITY DEFINER functions. If necessary, use a fixed search_path, schema-qualified references, explicit identity checks and restricted EXECUTE grants.

## 7. Final logical database contract

Use UUID primary keys, TIMESTAMPTZ timestamps, NUMERIC(10,2) for BDT money, and TEXT for phone numbers and transaction IDs. Generate TypeScript types from the actual schema. The following is the agreed logical model; physical nullability, constraints and migration order must be implemented explicitly.

| Table             | Columns / keys                                                                                                                                                                                                                                                                                          |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth.users`      | Supabase-managed identity and credentials; never store passwords in application tables                                                                                                                                                                                                                  |
| `users`           | `id` PK/FK auth.users, `name`, `email` unique, `phone`, `image_url`, `image_public_id`, `is_blocked`, `block_reason`, `blocked_by` FK admins, `blocked_at`, `created_at`, `updated_at`                                                                                                                  |
| `admins`          | `id` PK/FK auth.users, `name`, `email` unique, `phone`, `image_url`, `image_public_id`, `created_at`                                                                                                                                                                                                    |
| `categories`      | `id` PK, `name` unique, `slug` unique, `created_at`                                                                                                                                                                                                                                                     |
| `products`        | `id` PK, `category_id` FK categories, `created_by` FK admins, `name`, `slug` unique, `image_url`, `image_public_id`, `description`, `tags` TEXT[], `bestseller`, `stock`, `price`, `is_active`, `created_at`, `updated_at`                                                                              |
| `favorites`       | `user_id` FK users, `product_id` FK products, composite PK, `created_at`                                                                                                                                                                                                                                |
| `carts`           | `id` PK, `user_id` unique FK users, `updated_at`                                                                                                                                                                                                                                                        |
| `cart_items`      | `id` PK, `cart_id` FK carts, nullable `product_id` FK products or `custom_order_id` FK custom_orders, `quantity`, `created_at`                                                                                                                                                                          |
| `custom_orders`   | `id` PK, `user_id` FK users, nullable `admin_id` FK admins, nullable `reference_product_id` FK products, `title`, `description`, optional `reference_image_url`, `reference_image_public_id`, nullable `quoted_price`, `status`, `admin_note`, `created_at`, `reviewed_at`, `accepted_at`, `updated_at` |
| `orders`          | `id` PK, `user_id` FK users, nullable `admin_id` FK admins, `order_number` unique, `customer_name`, `customer_phone`, `delivery_address`, `subtotal`, `delivery_charge`, `total_amount`, `status`, `status_reason`, `created_at`, `updated_at`                                                          |
| `order_items`     | `id` PK, `order_id` FK orders, nullable `product_id` FK products or `custom_order_id` FK custom_orders, `item_name`, `quantity`, `unit_price`                                                                                                                                                           |
| `payment_methods` | `id` PK, `created_by` FK admins, `provider`, `account_name`, `account_number`, `account_type`, `is_active`, `created_at`                                                                                                                                                                                |
| `payments`        | `id` PK, `order_id` FK orders, `payment_method_id` FK payment_methods, nullable `verified_by` FK admins, `receiver_number`, `sender_number`, `transaction_id`, `amount`, `status`, `rejection_reason`, `created_at`, `verified_at`                                                                      |
| `notifications`   | `id` PK, `user_id` FK users, nullable `order_id`, `custom_order_id`, `payment_id` FKs, `title`, `message`, `is_read`, `created_at`                                                                                                                                                                      |
| `visitors`        | `id` PK, nullable `user_id` FK users, `session_id`, `page_path`, `visited_at`                                                                                                                                                                                                                           |
| `website_assets`  | Future: `id` PK, `updated_by` FK admins, `asset_key` unique, `asset_url`, `public_id`, `updated_at`                                                                                                                                                                                                     |

14 active application tables plus one future table. No separate product_images table: exactly one image per product. No saved addresses: delivery details are captured during checkout. Guests only browse. Each custom request represents one quoted cart/order item.

### Data integrity

- Nonnegative stock and prices; positive quantities and payment amounts; custom item quantity exactly one.
- Each cart/order item references exactly one regular product or custom request. Enforce with CHECK constraints.
- Unique regular product per cart; unique custom request per cart and across completed checkout records (prevent repeat purchase). Enforce request ownership and accepted status transactionally.
- Preserve historical item name and unit price. Archive products referenced by historical orders; do not cascade-delete orders or payments.
- Lock relevant rows and validate availability, ownership, statuses and totals during checkout. Reserve or deduct stock atomically. Release stock once when an applicable order fails; expiration and retry policy require a defined business decision.
- Maintain `updated_at` through database triggers or consistent trusted writes.
- Keep email synchronized with Supabase Auth if duplicated. Use indexes for foreign keys and frequent filters (status, customer, creation time); use pagination for large lists.
- Only the system or authorized admins create notifications; customers may mark their own notifications read, not rewrite their contents.

## 8. CMS modules and acceptance criteria

### Dashboard

Show real database-backed counts: registered customers, active products, pending/completed/not-completed orders, pending custom requests, payments awaiting verification and visitor statistics. Use clearly labeled date ranges and distinguish page views from unique sessions. Revenue, if shown, must be labeled precisely (e.g. verified gross receipts; not net revenue). Do not hardcode metrics or mix payment and order status.

### Product and category management

- List, search by name/tags, filter by category, bestseller, active state and stock; paginate and sort.
- Create/edit product with name, single image, description, tags, bestseller, stock, category and price. Generate a unique slug; preserve existing URL when practical.
- Validate required fields, nonnegative price/stock, integer stock and category existence. Trim/deduplicate tags. Display price in BDT (৳).
- Provide image preview, upload progress/error state and replacement. Keep the old image until the database update succeeds. Clean up newly uploaded orphan images when safe; log cleanup failures for retry.
- Archive historical products; destructive deletion requires confirmation and safe FK behavior. Clean up Cloudinary assets only when no remaining references need them.
- Manage category name and slug; prevent deleting categories still in use unless a safe reassignment is explicitly requested.

### Customers

- Paginated list with name, email, phone, registration date and blocked state. Search and filter.
- View customer profile and associated orders/custom requests as needed. Never display passwords or credentials.
- Block/unblock with confirmation, reason, acting admin and timestamp. Blocking must be enforced in RLS and trusted business functions. Never block or mutate an admin through customer endpoints.

### Custom requests and quotations

Allowed state transitions:

```text
pending -> quoted       (admin sets quoted_price and optional note)
pending -> rejected     (admin gives reason)
quoted  -> accepted     (owning customer agrees)
quoted  -> declined     (owning customer declines)
accepted -> ordered     (transactional checkout only)
```

- Show title, description, customer, optional reference product and optional private reference image.
- Admin may quote a pending request or reject it. Admin must not accept a quote on behalf of the customer.
- Once accepted, the quoted price and specification are immutable. Any requote workflow needs explicit renewed approval and a separately defined transition policy; do not silently edit an accepted quote.
- Notify the customer when a quote is issued or request rejected. Use atomic state transitions to prevent stale concurrent updates.
- One custom request equals one quoted item; quantity is always 1. The accepted request may be added to the customer's cart, but it is not yet a confirmed order.

### Purchase orders

Order statuses: `pending`, `completed`, `not_completed`.

- List and filter orders by number, customer, date, status and payment verification. Show regular/custom item labels, snapshots, quantity, prices, delivery details and payment history.
- Orders start pending. Only authorized admins may transition pending orders to completed or not_completed. Completion requires full verified payment. A nonblank reason is mandatory for not_completed.
- Do not reopen terminal orders or change order totals silently. Any exceptional reopening, refund or adjustment workflow requires a defined policy.
- Status changes, stock handling and notification creation should be transactional and idempotent.

### Manual payments

Providers: `bkash`, `nagad`. Payment statuses: `pending`, `verified`, `rejected`.

- Admin configures active receiving accounts and account type. Use appropriate business/merchant accounts; do not collect customer PINs, OTPs or credentials.
- Customers submit sender number, transaction ID and amount after transferring funds. The CMS displays these details with the order total and receiver account snapshot.
- Admin must independently check actual provider transaction history, receiver, sender, reference and amount before verification. A submitted transaction ID alone is not proof of payment.
- Full payment only for v1; no partial payments. Reject incorrect submissions with a reason. A customer may retry rejected payments with a new submission or corrected details, without duplicating verified receipts.
- Verification must be atomic: lock order/payment, confirm pending state and matching total, enforce no previously verified payment for that order, and prevent reuse of the same provider transaction. Use database-enforced uniqueness for verified transactions across all receiving accounts as applicable to provider identifier semantics. Persist or reliably derive an immutable provider identifier; do not allow payment method edits to undermine deduplication.
- Do not change verified payment records through ordinary CRUD. Notify the customer on verification/rejection. Payment verification does not automatically mark the purchase order completed.
- Refunds and unpaid-order expiry are unresolved business rules. Do not invent an automatic refund or expiry behavior. Clearly surface paid but unsuccessful orders for manual resolution.

### Notifications

Create persisted notifications for order placement, order completion/failure, custom quote/rejection, payment verification/rejection. Include a relevant entity reference and readable message. Use Supabase Realtime if configured, but retain persisted records as the source of truth. Avoid duplicate notifications on retries.

### Visitor analytics

Report page views and distinct session IDs separately. Support date filtering and sensible timezone handling (Asia/Dhaka for admin presentation). Anonymous visitors have nullable user IDs. Do not expose individual tracking records publicly or collect unnecessary personal data. Use a rate-limited trusted ingestion path, avoid counting admin pages as storefront traffic, and consider retention/aggregation to control database usage. Session counts are approximate, not exact unique humans.

### Website assets (future)

Reserve support for logo, hero banner, promotional images and other named assets. Do not implement until requested. Use unique asset keys, Cloudinary identifiers, authorized updates and safe replacement cleanup.

## 9. Cloudinary media handling

Suggested logical folders: `tasmade/products`, `tasmade/users`, `tasmade/admins`, `tasmade/custom-orders`, `tasmade/assets`. Account folder mode may affect exact public IDs; always save the returned `public_id` and delivery reference, never derive them from folder names.

- Admin product uploads must use authenticated server-side upload or authorized direct signed uploads. Do not expose an unrestricted unsigned preset. For direct uploads, sign server-selected parameters only and verify the resulting asset before saving it.
- Validate file size, actual image format and upload ownership. Initial proposed limit: 4 MiB per image for server uploads; JPEG, PNG, WebP. Adjust only for hosting/request limits and project requirements.
- Product images are public. Profile images follow intended access policy. Custom reference images use authenticated/private delivery with server authorization and appropriate short-lived access; folder names alone are not access control.
- Store image URL/delivery reference and public ID in Supabase. Delete through the server using verified database references, not arbitrary client-supplied public IDs. Account for delivery type when deleting private assets.
- Use Cloudinary optimization (automatic format/quality and suitable dimensions) and avoid unnecessary variants that consume credits.
- Cloudinary and PostgreSQL are not one transaction. Use compensating cleanup, retry-safe operations and logging when one succeeds and the other fails.

## 10. CMS UI standards

- Strict global layout rule: on every page that displays the site footer except the homepage (`/`), keep it at the viewport bottom when content is short and after content when it is long. Preserve the homepage's original document flow for its GSAP animation presentation. Enforce this through the shared layout; never use a fixed footer or page-specific spacing to achieve it. Verify short, empty, loading and error states on desktop and mobile.
- Strict global back-button rule: every back navigation link or button uses the shared `back-button` class: pill shape, thin muted pink outline, pale background, left arrow and visible destination text inside, matching the supplied “Back to home” reference. Apply on all pages, including in-page back actions. Keep hover and keyboard-focus states accessible.

- Use the existing branding; if absent, choose a clean neutral admin UI rather than inventing a new storefront brand.
- Sidebar navigation, dashboard summary, tables with search/filter/pagination, clear status labels, confirmation dialogs for destructive actions.
- Forms should be simple and accessible. Disable duplicate submissions while pending; keep user input on recoverable errors.
- TanStack Query keys should be stable and include filters/pagination. Invalidate affected queries after successful mutations. Do not treat cached client data as an authorization or payment source.
- Display BDT prices consistently and format timestamps for Asia/Dhaka. Store timestamps in UTC-compatible TIMESTAMPTZ.
- No public exposure of private customer details, signed image access URLs, or payment transaction data in logs or analytics.

## 11. Testing and definition of done

At minimum test, where the relevant feature is implemented:

- Guest and customer cannot call admin APIs; blocked customer cannot perform protected actions; admin/customer membership cannot be escalated.
- Product CRUD, one-image replacement, invalid stock/price rejection, orphan cleanup and preservation of historical order references.
- Custom quote issuance/rejection, unauthorized price edits denied, customer acceptance required before checkout, quantity fixed at 1 and duplicate purchase denied.
- Checkout with regular and custom items, atomic stock/price checks, simultaneous checkout safety and repeat request handling.
- Payment matching, incorrect payment rejection, duplicate transaction prevention, concurrent verification, retry and completion gate.
- Order failure requires reason; notification generated once; stock not released twice.
- Analytics access and distinction between session counts and page views.
- Responsive layouts, loading/error/empty states, lint, typecheck and production build.

Do not declare a feature complete until its permissions, validation and failure paths have been addressed. Report tests that were not possible to execute.

## 12. Implementation order

1. Inspect existing repository and reconcile the logical schema with actual migrations.
2. Admin authentication, authorization and RLS foundations.
3. Categories, products and Cloudinary integration.
4. Customer list and block/unblock.
5. Custom request review and quotation.
6. Order management and checkout contract integration.
7. Payment methods and manual payment verification.
8. Notifications and dashboard analytics.
9. Website asset management only when requested.

## 13. Open decisions / assumptions

The confirmed design uses manual bKash/Nagad payments, checkout-time delivery addresses, one product image, guest browse-only access and single custom-request quantity. Additional v1 design assumptions are full prepayment, rejected-payment retries, separately stored delivery charges, archived historical products, and future asset management. Exact delivery fee rules, payment account details, refund procedure, stock reservation expiry/release policy and exceptional order reopening remain unspecified. Do not hardcode or invent them. The current repository and deployed schema have not been inspected for this document.

## 14. Core Principle

`page.tsx` is a **composition layer only**. It must not contain large blocks of JSX, business logic, or UI details. All UI lives in components, organized by page or feature.

## 15. What `page.tsx` May Contain

- Imports of section components
- Server-side data fetching (async Server Component)
- Passing fetched data to components as props
- `generateMetadata` / `metadata` exports
- Layout composition (arranging sections in order)

## 16. What `page.tsx` Must NOT Contain

- More than ~40 lines of JSX
- Inline UI sections (hero, cards, tables, forms, modals)
- Complex `useState` / `useEffect` logic
- Helper functions, formatters, or type definitions (move to `lib/` or `types/`)
- Hard-coded content arrays that belong in a data file
- Styling or markup that repeats elsewhere in the app

If `page.tsx` grows beyond these limits, split it before finishing the task.

## 17. Folder Structure

```
app/
  (routes)/
    <page-name>/
      page.tsx              # composes sections only
components/
  ui/                       # generic primitives (Button, Input, Modal, Badge)
  shared/                   # reused across many pages (Navbar, Footer, Sidebar)
  <page-or-feature>/        # page-specific components, one folder per page/feature
    SectionName.tsx
hooks/                      # custom hooks (useDebounce, useCart)
lib/                        # helpers, API clients, formatters, constants
types/                      # shared TypeScript types and interfaces
```

### Placement rules

| Component type                                | Location                        |
| --------------------------------------------- | ------------------------------- |
| Generic, no business logic, used anywhere     | `components/ui/`                |
| Used by 2+ different pages/features           | `components/shared/`            |
| Used by one page or feature only              | `components/<page-or-feature>/` |
| Used by one route and nothing else (optional) | `app/<route>/_components/`      |

Pick **one** convention (global `components/<page-or-feature>/` or route-level `_components/`) and use it consistently. The default for this repo is global `components/<page-or-feature>/`.

## 18. Splitting Rules

Create a new component when a section:

- Is reusable, or likely to be reused
- Has its own state, effects, or event handlers
- Is a distinct visual section (Hero, Features, Pricing, FAQ, Table, Filters)
- Makes the parent file hard to scan

Do **not** split when a piece is tiny (under ~20 lines), used once, and has no state. Avoid creating a file per `<div>`.

## 19. Server vs Client Components

- Default to **Server Components**. Do not add `"use client"` unless required.
- Add `"use client"` only to components that use state, effects, browser APIs, or event handlers.
- Push `"use client"` as far down the tree as possible. Wrap only the interactive leaf, not the whole section.
- Fetch data in Server Components (usually `page.tsx` or a server section) and pass it down as props.
- Never mark `page.tsx` as `"use client"` just to use a hook. Extract the interactive part into a client component instead.

## 20. Naming Conventions

- Component files and names: `PascalCase` (`StatsCards.tsx`)
- Hooks: `camelCase` starting with `use` (`useOrders.ts`)
- Utility files: `camelCase` or `kebab-case`, pick one and stay consistent
- Folders: `kebab-case` (`user-profile/`)
- One exported component per file; file name matches the component name
- Prefer default exports for components, named exports for utilities and hooks

## 21. Props and Types

- Every component with props must have a typed props interface.
- Name it `<ComponentName>Props`.
- Shared types go in `types/`. Types used by a single component stay in that file.
- Do not use `any`. Use `unknown` or proper types.

```tsx
interface StatsCardsProps {
  stats: Stat[];
}

export default function StatsCards({ stats }: StatsCardsProps) {
  // ...
}
```

## 22. Data, Constants, and Logic

- Static content (nav links, feature lists, FAQ items) goes in `lib/constants/` or a `data.ts` beside the feature, not inline in JSX.
- API calls and data transformations go in `lib/` or `services/`, not inside components.
- Reusable stateful logic goes in `hooks/`.

## 23. Imports

- Use the `@/` path alias for all imports (`@/components/dashboard/StatsCards`).
- Avoid deep relative paths like `../../../`.
- Barrel files (`index.ts`) are allowed per folder for short imports, but do not nest barrels or re-export entire large folders (hurts tree-shaking).
- Order imports: React/Next, third-party, `@/` internal, relative, styles.

## 24. Styling

- Follow the styling approach already used in the repo (Tailwind, CSS Modules, etc.). Do not introduce a new one.
- Keep styles with the component. Do not create global CSS for component-specific styling.
- Reuse `components/ui/` primitives instead of re-styling raw elements.

## 25. Adding a New Page: Checklist

1. Create `app/<route>/page.tsx` with composition only.
2. Create `components/<page-name>/` for the page's components.
3. Build each section as its own component in that folder.
4. Move shared pieces to `components/shared/` or `components/ui/` if they already exist or are reused.
5. Put types in `types/`, constants in `lib/`, hooks in `hooks/`.
6. Mark only interactive components with `"use client"`.
7. Confirm `page.tsx` is short and readable.

## 26. Refactoring an Existing Large `page.tsx`

1. Identify logical sections (header, hero, list, filters, footer).
2. Extract each section into `components/<page-name>/`.
3. Move inline data, types, and helpers to the proper folders.
4. Extract only the interactive parts as client components.
5. Keep behavior and visuals **identical**. Refactoring must not change functionality or design.
6. Run lint, type check, and build to verify nothing broke.

## 27. Quality Checks Before Finishing

Always run these and fix any errors:

```
npm run lint
npx tsc --noEmit
npm run build
```

(Use the package manager already in the repo: pnpm, yarn, or bun.)

## 28. Do Not

- Do not put everything in `page.tsx`.
- Do not create folders by file type (`cards/`, `modals/`, `tables/`) that mix unrelated pages.
- Do not duplicate components. Search `components/` for an existing one first.
- Do not add dependencies without asking.
- Do not change unrelated files or rename existing structure unless asked.
- Do not leave unused imports, dead code, or commented-out blocks.

## 29. When Unsure

If a placement decision is unclear (shared vs page-specific, split vs inline), choose the simpler option, follow the closest existing pattern in the repo, and mention the decision briefly in your summary.
