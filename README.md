# Tas Made

**Handmade crochet, thoughtfully ordered.**

A full-stack, mobile-first e-commerce and custom-order management platform for a handmade crochet business. Tas Made brings product discovery, personalized commissions, checkout, payment verification, order tracking and business administration together in a single application.

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)](https://nextjs.org/) [![React](https://img.shields.io/badge/React-19-087ea4?logo=react)](https://react.dev/) [![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/) [![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ecf8e?logo=supabase)](https://supabase.com/) [![Bun](https://img.shields.io/badge/Bun-runtime-f5e1da?logo=bun)](https://bun.sh/)

[Repository](https://github.com/nekokaito/tas-made) · [Features](#features) · [Architecture](#system-architecture) · [Getting started](#getting-started) · [Testing](#testing-and-quality)

---

## Product overview

Unlike a conventional catalog-only store, Tas Made supports both inventory-backed purchases and made-to-order crochet commissions. Customers can request a personalized piece, receive a quotation from the maker, accept the price and purchase the approved request through the same checkout experience as regular products.

The administrative CMS is the operational counterpart of the storefront: it manages the catalog, customer accounts, quotations, order fulfillment, manual payment reconciliation, delivery rates, content and customer communication. It reduces the need to maintain separate spreadsheets, chat histories and payment records.

### Features

| Storefront and customer experience | Business operations (CMS) |
| --- | --- |
| Responsive catalog, search, categories and new arrivals | Dashboard, business metrics and live visitor count |
| Product details, favorites and shopping bag | Product and category management, stock and visibility |
| Custom commissions and existing-product requests | Quotation review, pricing and rejection |
| Email/password, email OTP and Google sign-in | Separate administrator authentication and profile |
| Delivery details and manual payment submission | Receiving accounts, payment verification and delivery rates |
| Order history, status tracking and PDF receipts | Order fulfillment and failure management |
| In-app notifications and email preferences | Notification inbox and email delivery settings |
| Onboarding, Instagram reels and complaint submission | Reels publishing, complaint handling and customer blocking |

### Access model

| Capability | Guest | Customer | Administrator |
| --- | --- | --- | --- |
| Public catalog and published content | Yes | Yes | Public storefront access |
| Customer account, favorites, requests and checkout | Sign-in required | Own records | Not through customer portal |
| Manage catalog, quotations, payments and orders | No | No | Yes |
| Read business analytics and CMS notifications | No | No | Yes |
| Submit a complaint | Supported | Supported | Manage via CMS |

Customer and administrator identities are deliberately separated. Public registration cannot provision an administrator.

## Technology stack

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Application | Next.js 16, React 19, TypeScript 5 | App Router, pages, route handlers, typed application logic |
| Styling | Tailwind CSS 4, CSS Modules, Radix UI/shadcn patterns | Responsive interfaces and accessible primitives |
| Animation | GSAP 3, Framer Motion 12 | Onboarding, storefront motion and UI transitions |
| Client state | Zustand 5 | Shopping bag and other local UI state |
| Remote state | TanStack Query 5 | Fetching, caching, polling and invalidation |
| Forms | React Hook Form, Zod | Input validation and form handling |
| Data and identity | Supabase JS, Supabase SSR, PostgreSQL | Auth, cookie sessions, SQL functions, RLS and persistence |
| Live updates | Supabase Realtime and RPC polling | Notification events and visitor metrics |
| Media | Cloudinary, Next Image | Uploads, image delivery and transformation |
| Receipts | Canvas 2D, Blob, custom PDF 1.4 serializer | Browser-side downloadable A4 documents |
| Email | Supabase Auth email; Gmail API or Resend for notification delivery | Verification, recovery and operational messages |
| Analytics | PostgreSQL analytics, Vercel Analytics dependency | Operational measurement and web analytics integration |
| Tooling | Bun, Node.js, ESLint, Prettier, PGlite | Development, builds, formatting and local tests |
| Deployment | Vercel + hosted Supabase + Cloudinary | Application hosting, database and media infrastructure |

Versions are major versions declared in the repository's `package.json`, not claims about the currently installed lockfile or hosted environment.

## System architecture

Tas Made is a full-stack Next.js application backed by managed infrastructure. It does not require a separate Express server. Next.js route handlers coordinate authentication, validation and business operations, while PostgreSQL protects data and executes sensitive state transitions.

```mermaid
flowchart TD
    G[Guest or customer] --> S[Storefront]
    A[Administrator] --> C[CMS]
    S --> Q[React Query and Zustand]
    C --> Q
    Q --> N[Next.js route handlers]
    S --> P[Anonymous analytics RPCs]
    C --> L[Admin visitor count RPC]
    N --> H[Supabase Auth and session checks]
    N --> D[PostgreSQL tables and RPCs]
    H --> D
    P --> D
    L --> D
    D --> R[Supabase Realtime]
    R --> C
    N --> M[Cloudinary media]
    D --> E[Notification email queue]
    E --> W[Scheduled email worker]
    W --> X[Gmail API or Resend]
    H --> Y[Auth email provider]
```

### Responsibilities and trust boundaries

- **Presentation:** App Router pages and feature components render the customer and CMS experiences. Browser state is useful for responsiveness, not authorization.
- **API:** Route handlers parse requests, validate inputs, verify applicable sessions and translate database failures into meaningful responses.
- **Service layer:** Modules under `lib/` coordinate catalog access, authentication, media, checkout, administration and email.
- **Database:** PostgreSQL constraints, row-level security (RLS), role checks and transactional RPCs enforce ownership and business invariants. RPC means remote procedure call: a client invokes a database function through Supabase's API.
- **External services:** Cloudinary handles image assets; Supabase Auth handles identities; email providers deliver messages. Server-only credentials are not part of browser bundles.

### Project structure

```text
tas-made/
├── app/                  # App Router pages, layouts and API handlers
│   ├── api/              # Customer, CMS, catalog, checkout and internal APIs
│   ├── auth/callback/    # Auth callback
│   ├── cms/              # Admin login and management screens
│   ├── products/         # Catalog
│   ├── custom-order/     # Custom commissions and product requests
│   ├── checkout/         # Delivery and payment flow
│   └── orders/           # Customer order history
├── components/           # Feature-oriented React components
├── context/providers.tsx # Application providers
├── hooks/                # Query and feature hooks
├── lib/                  # Domain logic, stores and service integrations
│   ├── auth/             # Customer identity, session and validation
│   ├── cms/              # Admin services, media, notifications, receipts
│   └── supabase/         # Browser, server and anonymous clients
├── public/               # Branding, artwork and static assets
├── scripts/              # Database type generation
├── supabase/
│   ├── migrations/       # Versioned schema and business rules
│   └── cms-notification-email-cron.sql
├── test/                 # Unit, UI, API and database tests
├── types/                # Generated database types and domain types
├── proxy.ts              # Next.js request/session boundary
├── .env.example          # Configuration template
└── package.json          # Dependencies and scripts
```

## Core workflows

### 1. Authentication and sessions

Customers register with their account details, including a phone number. Supabase Auth handles passwords and issues sessions; application profiles contain business/account information rather than passwords. Email verification and recovery use OTP handling. Google authentication uses the auth callback. The callback exchanges supported confirmation credentials for a session and verifies customer membership.

```mermaid
sequenceDiagram
    actor Customer
    participant UI as Customer auth UI
    participant API as Next.js auth API
    participant Auth as Supabase Auth
    participant DB as PostgreSQL profiles
    Customer->>UI: Register with account details
    UI->>API: Submit validated signup input
    API->>Auth: Create identity
    Auth->>DB: Provision customer profile
    Auth-->>Customer: Verification email
    Customer->>UI: Enter email OTP
    UI->>API: Verify code
    API->>Auth: verifyOtp
    Auth-->>API: Session or verification error
    API->>DB: Check customer membership and status
    API-->>UI: Cookie-backed session or error
```

Relevant modules: `app/api/auth/`, `app/auth/callback/route.ts`, `lib/auth/`, `lib/supabase/`, `proxy.ts`. Admin login uses separate CMS session endpoints and trusted provisioning. Blocked customers and administrator identities are rejected from customer-only operations. The OTP expiry and delivery quotas depend on Supabase project configuration.

### 2. Catalog and inventory

The CMS is the source of truth for products. The storefront reads active products via `/api/catalog` using an anonymous Supabase client, even when the visitor is authenticated. The catalog includes categories, stock, prices, tags and bestseller flags.

`lib/cms/catalog.ts` reads batches of 500 rows, orders newest first with a stable ID tie-breaker, and generates a SHA-256 revision of the resulting catalog. Next.js `unstable_cache` caches the result for 30 seconds under the `storefront-catalog` tag. Relevant successful CMS mutations explicitly invalidate that tag; reels have their own cache tag.

```mermaid
sequenceDiagram
    actor Shopper
    participant UI as Storefront
    participant API as Catalog route
    participant Cache as Next.js data cache
    participant DB as Supabase PostgreSQL
    Shopper->>UI: Browse products
    UI->>API: Request catalog
    API->>Cache: Get cached catalog
    alt Cache miss or revalidation
        Cache->>DB: Select active products and categories
        DB-->>Cache: Product batches
    end
    Cache-->>API: Products and revision
    API-->>UI: Catalog response
```

Product rules include one public image, integer stock, BDT prices, names up to 28 characters and descriptions up to 124 characters. Immutable public codes such as `TAS-PR001` coexist with internal UUIDs. Links such as `/tas-pr001_billu` resolve by product code; legacy UUID links remain supported. Disabling a product hides it from customers without destroying historical references. Product deletion is intentionally rejected; unused categories can be deleted. Stale CMS edits are rejected using saved timestamps.

### 3. Favorites and shopping bag

Favorites are associated with the authenticated customer, using CMS product UUIDs. The shopping bag uses client state to manage the shopping experience; persisted browser state must not be treated as authoritative for stock, pricing or quotation eligibility. Checkout delegates these checks to the server and database. Query keys and account-aware session handling prevent cached customer data from being mistaken for another account's data.

Relevant modules: `hooks/useFavorites.ts`, `lib/cart-store.ts`, `components/bag/`, `components/wishlist/`, `app/api/auth/favorites/`.

### 4. Custom orders and quotations

A customer can submit a commission with an idea, descriptive details and reference media as required by the current form/schema, or request an existing product. Ordinary custom requests and existing-product requests have different input paths. Reference photos for commissions are private rather than ordinary catalog images.

```mermaid
flowchart TD
    A[Customer submits request] --> B[Pending review]
    B --> C{CMS decision}
    C -->|Reject| D[Rejected request]
    C -->|Set price and note| E[Quoted request]
    E --> F{Customer decision}
    F -->|Accept| G[Accepted quotation]
    F -->|Decline| H[Not purchased]
    G --> I[Add eligible request to bag]
    I --> J[Checkout with regular or custom items]
    J --> K[Order and payment workflow]
```

Only pending requests can be quoted or rejected by the CMS; customers must accept their own quotations. Custom items are single-quantity commissions. The server exposes a `hasImage` indicator instead of leaking private Cloudinary asset IDs. Authorized reference endpoints issue short-lived access URLs (60 seconds). The diagram describes the business lifecycle, not an exhaustive list of database enum values.

Relevant sources: `app/api/custom-orders/route.ts`, `lib/custom-orders.ts`, `lib/custom-request-input.ts`, `lib/custom-request-media.ts`, `components/custom-order/` and custom-request migrations.

### 5. Checkout, payment and fulfillment

Checkout combines the customer contact information, delivery address, delivery rate, regular products and eligible custom items. `POST /api/checkout` performs an origin check, requires a customer session, validates the payload and calls `customer_start_checkout`. It reads the resulting checkout state via `customer_checkout_status`.

Payments are **manual**, not an automated payment-gateway settlement. The customer follows the receiving-account instructions and submits transaction details. Staff must verify the actual payment-provider history before marking a payment verified.

```mermaid
sequenceDiagram
    actor Customer
    participant UI as Checkout UI
    participant API as Checkout API
    participant DB as PostgreSQL RPCs
    actor Admin
    Customer->>UI: Confirm bag and delivery details
    UI->>API: POST checkout with reference ID
    API->>DB: customer_start_checkout
    DB-->>API: Validated checkout state
    API-->>UI: Order and payment instructions
    Customer->>UI: Submit payment details
    UI->>API: Update checkout
    API->>DB: Record submission
    Admin->>DB: Review payment through CMS
    alt Payment matches actual provider history
        Admin->>DB: Verify payment
        DB-->>Customer: Notification and receipt eligibility
        Admin->>DB: Complete order when fulfilled
    else Invalid payment or unsuccessful order
        Admin->>DB: Reject payment or record failure as applicable
        DB-->>Customer: Status or reason
    end
```

Important invariants:

- Database operations validate current product/custom-order eligibility and checkout amounts rather than trusting the submitted browser total.
- Checkout records stock deductions transactionally where applicable. Failed orders release previously deducted stock once; imported orders without a recorded deduction must not inflate inventory.
- Payment verification requires a full matching amount and prevents duplicate verified transactions. A verified payment does not automatically mean the order has been fulfilled.
- Only pending orders can be closed; completion requires full verified payment and failure requires a reason.
- Paid unsuccessful orders require manual resolution. Automated refunds or payment settlement are not implied.
- Checkout references and conflict handling help prevent duplicate or stale operations.

Sources: `app/api/checkout/`, `lib/checkout-server.ts`, `lib/checkout-payment.ts`, `lib/delivery-rates-server.ts`, checkout, delivery-rate and receipt migrations.

### 6. PDF receipt generation

Tas Made implements its own browser-side PDF pipeline rather than relying on jsPDF or a remote PDF service. Receipt eligibility is enforced in PostgreSQL: customer receipts require ownership and a verified payment. `customer_order_receipt` returns order, item and payment details through the authorized receipt API.

```mermaid
flowchart LR
    A[Authorized receipt API] --> B[Receipt data]
    B --> C[Canvas 2D renderer]
    M[Brand assets and optional thumbnails] --> C
    C --> D[JPEG page blobs]
    D --> E[Custom PDF 1.4 serializer]
    E --> F[Application PDF Blob]
    F --> G[Browser download]
```

The renderer uses a 794 × 1123 layout coordinate system, draws text, panels, icons and branding, handles page layout and loads images with timeouts. Missing optional catalog images do not need to prevent receipt generation. Each page becomes a JPEG blob at quality 0.92. The serializer builds PDF catalog/page/image objects, content streams, byte offsets, cross-reference table and trailer; A4 output uses 595.276 × 841.89 PDF points.

Because the output embeds raster page images, text is generally not selectable or searchable like a vector/text PDF. This is a deliberate technical trade-off, not an accessibility claim.

Source: [`render-order-receipt.ts`](lib/cms/render-order-receipt.ts), [`receipt-pdf-file.ts`](lib/cms/receipt-pdf-file.ts), [`DownloadReceiptButton.tsx`](components/orders/DownloadReceiptButton.tsx).

## Content management system

The CMS at `/cms` is a dedicated operational interface rather than a generic database editor. The catch-all API `app/api/cms/[...path]/route.ts` delegates reads/writes to `lib/cms/service.ts` and returns structured responses through the CMS HTTP layer. It runs in the Node.js runtime and is explicitly dynamic.

| Module | Responsibility |
| --- | --- |
| Dashboard | Operational totals, historical analytics and active visitors |
| Products and categories | Catalog publishing, stock, pricing and image management |
| Customers | Account administration and blocking |
| Custom requests | Review, quotations, rejection and reference previews |
| Orders | Customer details, fulfillment, status and receipts |
| Payments | Transaction review and manual verification |
| Receiving accounts and delivery rates | Checkout configuration |
| Reels | Manage published Instagram content |
| Notifications | Inbox, unread badges, history and email settings |
| Complaints | Review anonymous or customer-linked submissions |
| Profile and guide | Admin identity photo and in-app operational help |

### Live visitor analytics: how it actually works

Live visitors are measured using a heartbeat protocol, **not a Next.js WebSocket**. `StorefrontPresence.tsx` creates an anonymous UUID stored in browser local storage. Visible storefront tabs send `record_storefront_presence` every 20 seconds. A tab-local fallback is used if storage is unavailable.

```mermaid
sequenceDiagram
    participant Browser as Visible storefront tab
    participant RPC as record_storefront_presence
    participant DB as private.live_visitor_sessions
    participant Count as cms_live_visitor_count
    participant CMS as Admin dashboard
    loop Every 20 seconds while visible
        Browser->>RPC: Browser session UUID
        RPC->>DB: Insert or update last_seen_at
    end
    loop Every 5 seconds while CMS query is active
        CMS->>Count: Request count as authenticated admin
        Count->>DB: Count sessions seen in last 45 seconds
        DB-->>Count: Count
        Count-->>CMS: Updated metric
    end
```

- Heartbeats are deduplicated within 10 seconds on the client and database. Shared browser storage usually deduplicates tabs.
- Browser requests use an 8-second timeout; intervals and in-flight requests are cleaned up when the component unmounts.
- A private table stores session IDs and last-seen timestamps; an index supports time-window queries. Bounded cleanup removes up to eight entries older than five minutes after successful writes.
- The admin-only counting RPC considers sessions active during the previous 45 seconds. React Query polls every five seconds without background polling.
- Page-view tracking separately invokes `record_storefront_page_view`, normalizes product paths and excludes internal CMS/API/auth routes.

This metric estimates active browser sessions, not unique people or authenticated accounts. Blocked storage, network interruptions, multiple devices and fabricated anonymous traffic can affect accuracy. Historical metrics use Asia/Dhaka calendar dates; gross verified receipts are not net revenue.

Sources: `components/shared/StorefrontPresence.tsx`, `components/cms/CmsLiveVisitorCount.tsx`, `supabase/migrations/20261205100000_live_visitors.sql`, `20261205110000_storefront_analytics.sql`.

### Notifications and email

Persisted notifications retain history independently of whether a recipient is online. CMS notifications use a Supabase Realtime `postgres_changes` subscription filtered by `admin_id`; events invalidate relevant React Query caches. CMS inbox/summary queries also poll every 20 seconds. Customer notification queries poll every 30 seconds; account-specific query keys scope the data. Notification sounds require browser interaction to unlock audio.

```mermaid
flowchart TD
    A[Business event] --> B[Persist notification]
    B --> C[CMS Realtime event]
    C --> D[Invalidate query cache]
    B --> E[Customer and CMS polling]
    D --> F[Inbox and unread badges]
    E --> F
    B --> G[Email queue when configured and eligible]
    G --> H[Scheduled worker endpoint]
    H --> I[Gmail API or Resend]
```

The email worker is separate from Supabase Auth OTP delivery. Configure notification preferences, the worker secret and provider credentials before enabling scheduled processing. The repository includes `supabase/cms-notification-email-cron.sql` and an internal CMS notification email endpoint. Gmail notification delivery uses OAuth credentials and the `gmail.send` scope; it is not the same as an SMTP app password used for Auth emails. Resend is an alternative provider.

Sources: `hooks/useCmsNotifications.ts`, `hooks/useNotifications.ts`, `lib/cms/notification-email-server.ts`, `lib/cms/gmail-notification-email.ts`, `app/api/internal/cms-notification-email/`.

## Database design

PostgreSQL is the persistent source of truth. The following ER diagram is a simplified domain view, not a complete physical schema; auxiliary tables, enum types, policies and indexes are omitted. The exact deployed schema should be checked against the versioned migrations and generated `types/database.ts`.

```mermaid
erDiagram
    AUTH_USERS ||--o| USERS : customer_profile
    AUTH_USERS ||--o| ADMINS : admin_profile
    CATEGORIES ||--o{ PRODUCTS : groups
    USERS ||--o{ CUSTOM_ORDERS : submits
    PRODUCTS o|--o{ CUSTOM_ORDERS : reference
    USERS ||--o{ ORDERS : places
    ORDERS ||--o{ ORDER_ITEMS : contains
    PRODUCTS o|--o{ ORDER_ITEMS : regular_item
    CUSTOM_ORDERS o|--o{ ORDER_ITEMS : custom_item
    ORDERS ||--o{ PAYMENTS : receives
    PAYMENT_METHODS o|--o{ ORDERS : selected_method
    USERS ||--o{ NOTIFICATIONS : receives
    ADMINS ||--o{ CMS_NOTIFICATIONS : receives
    PRODUCTS {
        uuid id PK
        string product_code
        string name
        decimal price
        int stock
        boolean is_active
    }
    CUSTOM_ORDERS {
        uuid id PK
        uuid user_id FK
        uuid reference_product_id FK
        decimal quoted_price
        string status
    }
    ORDERS {
        uuid id PK
        uuid user_id FK
        string order_number
        decimal subtotal
        decimal delivery_charge
        decimal total_amount
        string status
    }
    ORDER_ITEMS {
        uuid id PK
        uuid product_id FK
        uuid custom_order_id FK
        int quantity
        decimal unit_price
    }
    PAYMENTS {
        uuid id PK
        uuid order_id FK
        string transaction_id
        decimal amount
        string status
    }
```

### Database Schema



```sql
CREATE TABLE public.admins (
  id uuid NOT NULL,
  name text NOT NULL CHECK (length(TRIM(BOTH FROM name)) >= 1 AND length(TRIM(BOTH FROM name)) <= 160),
  email text NOT NULL UNIQUE,
  phone text,
  image_url text,
  image_public_id text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT admins_pkey PRIMARY KEY (id),
  CONSTRAINT admins_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id)
);
CREATE TABLE public.users (
  id uuid NOT NULL,
  name text NOT NULL CHECK (length(TRIM(BOTH FROM name)) >= 1 AND length(TRIM(BOTH FROM name)) <= 160),
  email text NOT NULL UNIQUE,
  phone text,
  image_url text,
  image_public_id text,
  is_blocked boolean NOT NULL DEFAULT false,
  block_reason text,
  blocked_by uuid,
  blocked_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  notification_email_enabled boolean NOT NULL DEFAULT true,
  CONSTRAINT users_pkey PRIMARY KEY (id),
  CONSTRAINT users_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id),
  CONSTRAINT users_blocked_by_fkey FOREIGN KEY (blocked_by) REFERENCES public.admins(id)
);
CREATE TABLE public.categories (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE CHECK (length(TRIM(BOTH FROM name)) >= 1 AND length(TRIM(BOTH FROM name)) <= 160),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT categories_pkey PRIMARY KEY (id)
);
CREATE TABLE public.products (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL,
  created_by uuid NOT NULL,
  name text NOT NULL CHECK (length(TRIM(BOTH FROM name)) >= 1 AND length(TRIM(BOTH FROM name)) <= 160),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text),
  image_url text NOT NULL,
  image_public_id text NOT NULL,
  description text NOT NULL DEFAULT ''::text CHECK (char_length(description) <= 124) NOT VALI),
  tags ARRAY NOT NULL DEFAULT '{}'::text[] CHECK (cardinality(tags) <= 20),
  bestseller boolean NOT NULL DEFAULT false,
  stock integer NOT NULL DEFAULT 0 CHECK (stock >= 0),
  price numeric NOT NULL CHECK (price >= 0::numeric),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  product_code text NOT NULL DEFAULT private.next_product_code() UNIQUE CHECK (product_code ~ '^TAS-PR[0-9]{3,}$'::text),
  CONSTRAINT products_pkey PRIMARY KEY (id),
  CONSTRAINT products_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id),
  CONSTRAINT products_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.admins(id)
);
CREATE TABLE public.favorites (
  user_id uuid NOT NULL,
  product_id uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT favorites_pkey PRIMARY KEY (user_id, product_id),
  CONSTRAINT favorites_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id),
  CONSTRAINT favorites_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id)
);
CREATE TABLE public.carts (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT carts_pkey PRIMARY KEY (id),
  CONSTRAINT carts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);
CREATE TABLE public.custom_orders (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  admin_id uuid,
  reference_product_id uuid,
  title text NOT NULL CHECK (length(TRIM(BOTH FROM title)) >= 1 AND length(TRIM(BOTH FROM title)) <= 160),
  description text NOT NULL,
  reference_image_url text,
  reference_image_public_id text,
  quoted_price numeric CHECK (quoted_price >= 0::numeric),
  status text NOT NULL DEFAULT 'pending'::text CHECK (status = ANY (ARRAY['pending'::text, 'quoted'::text, 'rejected'::text, 'accepted'::text, 'declined'::text, 'ordered'::text])),
  admin_note text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  reviewed_at timestamp with time zone,
  accepted_at timestamp with time zone,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  product_code text NOT NULL DEFAULT private.next_custom_product_code() UNIQUE CHECK (product_code ~ '^TAS-CS[0-9]{3,}$'::text),
  is_product_request boolean NOT NULL DEFAULT false,
  CONSTRAINT custom_orders_pkey PRIMARY KEY (id),
  CONSTRAINT custom_orders_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id),
  CONSTRAINT custom_orders_admin_id_fkey FOREIGN KEY (admin_id) REFERENCES public.admins(id),
  CONSTRAINT custom_orders_reference_product_id_fkey FOREIGN KEY (reference_product_id) REFERENCES public.products(id)
);
CREATE TABLE public.cart_items (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  cart_id uuid NOT NULL,
  product_id uuid,
  custom_order_id uuid UNIQUE,
  quantity integer NOT NULL CHECK (quantity > 0),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT cart_items_pkey PRIMARY KEY (id),
  CONSTRAINT cart_items_cart_id_fkey FOREIGN KEY (cart_id) REFERENCES public.carts(id),
  CONSTRAINT cart_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id),
  CONSTRAINT cart_items_custom_order_id_fkey FOREIGN KEY (custom_order_id) REFERENCES public.custom_orders(id)
);
CREATE TABLE public.orders (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  admin_id uuid,
  order_number text NOT NULL UNIQUE,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  delivery_address text NOT NULL,
  subtotal numeric NOT NULL CHECK (subtotal >= 0::numeric),
  delivery_charge numeric NOT NULL CHECK (delivery_charge >= 0::numeric),
  total_amount numeric NOT NULL,
  status text NOT NULL DEFAULT 'pending'::text CHECK (status = ANY (ARRAY['pending'::text, 'completed'::text, 'not_completed'::text])),
  status_reason text,
  stock_deducted boolean NOT NULL DEFAULT false,
  stock_released boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  customer_email text,
  checkout_payment_method_id uuid,
  CONSTRAINT orders_pkey PRIMARY KEY (id),
  CONSTRAINT orders_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id),
  CONSTRAINT orders_admin_id_fkey FOREIGN KEY (admin_id) REFERENCES public.admins(id),
  CONSTRAINT orders_checkout_payment_method_id_fkey FOREIGN KEY (checkout_payment_method_id) REFERENCES public.payment_methods(id)
);
CREATE TABLE public.order_items (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL,
  product_id uuid,
  custom_order_id uuid UNIQUE,
  item_name text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price numeric NOT NULL CHECK (unit_price >= 0::numeric),
  CONSTRAINT order_items_pkey PRIMARY KEY (id),
  CONSTRAINT order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id),
  CONSTRAINT order_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id),
  CONSTRAINT order_items_custom_order_id_fkey FOREIGN KEY (custom_order_id) REFERENCES public.custom_orders(id)
);
CREATE TABLE public.payment_methods (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_by uuid NOT NULL,
  provider text NOT NULL CHECK (provider = ANY (ARRAY['bkash'::text, 'nagad'::text])),
  account_name text NOT NULL CHECK (length(TRIM(BOTH FROM account_name)) >= 1 AND length(TRIM(BOTH FROM account_name)) <= 160),
  account_number text NOT NULL CHECK (account_number ~ '^01[3-9][0-9]{8}$'::text),
  account_type text NOT NULL CHECK (account_type = ANY (ARRAY['merchant'::text, 'business'::text, 'personal'::text])),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT payment_methods_pkey PRIMARY KEY (id),
  CONSTRAINT payment_methods_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.admins(id)
);
CREATE TABLE public.payments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL,
  payment_method_id uuid NOT NULL,
  verified_by uuid,
  provider text NOT NULL CHECK (provider = ANY (ARRAY['bkash'::text, 'nagad'::text])),
  receiver_number text NOT NULL,
  sender_number text NOT NULL CHECK (sender_number ~ '^01[3-9][0-9]{8}$'::text),
  transaction_id text NOT NULL CHECK (length(TRIM(BOTH FROM transaction_id)) >= 1 AND length(TRIM(BOTH FROM transaction_id)) <= 100),
  amount numeric NOT NULL CHECK (amount > 0::numeric),
  status text NOT NULL DEFAULT 'pending'::text CHECK (status = ANY (ARRAY['pending'::text, 'verified'::text, 'rejected'::text])),
  rejection_reason text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  verified_at timestamp with time zone,
  CONSTRAINT payments_pkey PRIMARY KEY (id),
  CONSTRAINT payments_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id),
  CONSTRAINT payments_payment_method_id_fkey FOREIGN KEY (payment_method_id) REFERENCES public.payment_methods(id),
  CONSTRAINT payments_verified_by_fkey FOREIGN KEY (verified_by) REFERENCES public.admins(id)
);
CREATE TABLE public.notifications (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  order_id uuid,
  custom_order_id uuid,
  payment_id uuid,
  title text NOT NULL,
  message text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT notifications_pkey PRIMARY KEY (id),
  CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id),
  CONSTRAINT notifications_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id),
  CONSTRAINT notifications_custom_order_id_fkey FOREIGN KEY (custom_order_id) REFERENCES public.custom_orders(id),
  CONSTRAINT notifications_payment_id_fkey FOREIGN KEY (payment_id) REFERENCES public.payments(id)
);
CREATE TABLE public.visitors (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid,
  session_id text NOT NULL,
  page_path text NOT NULL,
  visited_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT visitors_pkey PRIMARY KEY (id),
  CONSTRAINT visitors_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);
CREATE TABLE public.reels (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  instagram_url text NOT NULL UNIQUE CHECK (instagram_url ~ '^https://www\.instagram\.com/reel/[A-Za-z0-9_-]{1,64}/$'::text),
  product_id uuid,
  is_published boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0 CHECK (display_order >= 0),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT reels_pkey PRIMARY KEY (id),
  CONSTRAINT reels_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id)
);
CREATE TABLE public.customer_onboarding (
  customer_id uuid NOT NULL,
  status text NOT NULL CHECK (status = ANY (ARRAY['dismissed'::text, 'completed'::text])),
  CONSTRAINT customer_onboarding_pkey PRIMARY KEY (customer_id),
  CONSTRAINT customer_onboarding_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.users(id)
);
CREATE TABLE public.cms_notifications (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind = ANY (ARRAY['order'::text, 'payment'::text, 'custom_request'::text, 'quote_response'::text, 'customer'::text, 'complaint'::text])),
  record_id uuid NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT cms_notifications_pkey PRIMARY KEY (id),
  CONSTRAINT cms_notifications_admin_id_fkey FOREIGN KEY (admin_id) REFERENCES public.admins(id)
);
CREATE TABLE public.customer_complaints (
  id uuid NOT NULL,
  user_id uuid,
  message text NOT NULL CHECK (length(btrim(message)) >= 10 AND length(btrim(message)) <= 2000),
  created_at timestamp with time zone NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT customer_complaints_pkey PRIMARY KEY (id),
  CONSTRAINT customer_complaints_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);
CREATE TABLE public.delivery_rates (
  id boolean NOT NULL DEFAULT true CHECK (id),
  inside numeric NOT NULL CHECK (inside >= 0::numeric),
  outside numeric NOT NULL CHECK (outside >= 0::numeric),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  CONSTRAINT delivery_rates_pkey PRIMARY KEY (id)
);

```

### Database engineering

- UUIDs identify internal records; human-readable product/order codes support customer-facing references.
- RLS and role-specific functions protect private customer and administrative records.
- SQL constraints and transactional functions protect state transitions, stock and payment integrity.
- `SECURITY DEFINER` functions require explicit authorization and carefully controlled grants/search paths. They should be reviewed as privileged code.
- Historical order items retain item names and unit prices independently of future catalog price changes.
- Versioned migrations evolve the schema; generated TypeScript types reflect the locally applied migration history.

## API reference

These are route families present in the source tree. Individual methods, input shapes and authorization rules are defined by their `route.ts` and validation/service modules. Bracketed segments indicate dynamic parameters, not literal URL text.

| Endpoint | Purpose |
| --- | --- |
| `/api/catalog` | Public active catalog |
| `/api/auth/signup`, `/api/auth/verification` | Customer registration and verification |
| `/api/auth/session`, `/api/auth/google`, `/auth/callback` | Session management and Google auth |
| `/api/auth/recovery`, `/api/auth/photo` | Recovery and customer profile image |
| `/api/auth/favorites`, `/api/auth/onboarding` | Customer preferences and onboarding |
| `/api/auth/orders` | Customer order history |
| `/api/auth/orders/[id]/receipt` | Authorized receipt data |
| `/api/auth/notifications`, `/api/auth/notification-email` | Notification history and email preferences |
| `/api/auth/complaints` | Complaint submission |
| `/api/custom-orders` | Request submission, listing and customer decisions |
| `/api/custom-orders/[id]/reference` | Authorized reference-image access |
| `/api/checkout`, `/api/checkout/[id]` | Checkout creation and subsequent updates/status |
| `/api/cms/session`, `/api/cms/[...path]` | Administrator sessions and management operations |
| `/api/cms/reference/[id]` | CMS reference-image access |
| `/api/cms/profile/photo` | Administrator profile image |
| `/api/cms/notifications`, `/api/cms/notification-email` | CMS inbox and email settings |
| `/api/internal/cms-notification-email` | Protected scheduled notification worker |

## Media and interface design

Cloudinary stores product and profile media and authenticated custom references. Public product uploads and customer photo endpoints validate JPEG, PNG and WebP input with a 4 MiB limit in the documented paths. Customer profile photos are cropped to 512 × 512. Database updates preserve previous images until a successful replacement; orphan cleanup is designed to avoid deleting media still referenced by records. Private commission photos must not be converted to public delivery URLs.

The visual identity uses soft lavender, paper textures, crochet illustrations and Loubag typography. GSAP and Framer Motion serve specific interactions rather than driving all rendering. Onboarding explains how to discover products, place a custom order, use checkout and track purchases. Motion and sound should remain optional and respect accessibility preferences; validate reduced-motion behavior when changing animation components.

## Security and reliability

| Control | Design intent |
| --- | --- |
| Supabase Auth | Delegate password handling and session issuance |
| Customer/admin separation | Reject public admin provisioning and cross-portal misuse |
| RLS and ownership checks | Prevent unauthorized record access |
| Zod and origin checks | Reject invalid or inappropriate mutation requests |
| Transactional RPCs | Protect order, stock, quotation and payment consistency |
| Server-only secrets | Keep privileged Supabase, Cloudinary and email credentials private |
| Private media | Serve reference images through authorized, expiring access |
| Cache scoping | Separate public catalog data from account-specific state |

Production operators should configure Auth rate limits, email deliverability and recovery settings, review RLS grants, rotate credentials, test concurrent checkout/payment operations and monitor failure logs. Do not log passwords, OTPs, tokens, complete payment details or private media URLs. This README describes architectural controls; it is not a security audit or a certification.

## Getting started

### Prerequisites

- Bun and a Node.js version supported by the installed Next.js version.
- Supabase project or an isolated local Supabase environment; Supabase CLI for migrations.
- Cloudinary account for media operations.
- Optional Gmail API or Resend configuration for notification emails.

### Install and configure

```bash
git clone https://github.com/nekokaito/tas-made.git
cd tas-made
bun install
cp .env.example .env.local
```

On PowerShell, use `Copy-Item .env.example .env.local` instead of `cp` if preferred. Populate configuration from your own project; never commit `.env.local` or actual credentials.

| Environment variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public client key, protected by RLS |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | Public media cloud name |
| `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Server-side Cloudinary operations |
| `CLOUDINARY_URL` | Optional alternative Cloudinary server configuration |
| `SUPABASE_SECRET_KEY` | Privileged server-side notification operations |
| `CMS_NOTIFICATION_FROM_EMAIL` | Notification sender |
| `CMS_NOTIFICATION_EMAIL_SITE_URL` | Public site URL used by email delivery |
| `CMS_NOTIFICATION_EMAIL_WORKER_SECRET` | Internal worker authentication |
| `CMS_NOTIFICATION_EMAIL_PROVIDER` | Notification provider (`gmail` or Resend configuration) |
| `CMS_NOTIFICATION_GMAIL_CLIENT_ID` | Gmail OAuth client ID |
| `CMS_NOTIFICATION_GMAIL_CLIENT_SECRET` | Gmail OAuth client secret |
| `CMS_NOTIFICATION_GMAIL_REFRESH_TOKEN` | Gmail offline-access refresh token |
| `RESEND_API_KEY` | Alternative email provider credential |

Consult `.env.example` for the canonical configuration and provider comments. The public Supabase publishable key is not a substitute for RLS. The secret key and worker/provider credentials must never use a `NEXT_PUBLIC_` prefix.

### Database initialization

For local development, review `supabase/config.jsonc` and the migrations, then use the Supabase CLI with your isolated environment:

```bash
supabase start
supabase migration up --local
bun run db:types
```

For a hosted project, first back up existing data and inspect migration history. Link only to the intended project and review the pending SQL before applying it:

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase migration list
supabase db push --dry-run
supabase db push
```

The app does not automatically apply migrations. Never reset a production database to resolve migration history conflicts. Existing environments may need reconciliation before applying initial-schema migrations.

### Configure authentication

Enable the intended email/password and Google providers in Supabase Auth. Set the correct Site URL and explicitly allow development and production callback URLs such as `http://localhost:3000/auth/callback`. Configure email confirmation and recovery templates for the implemented OTP flow, using the Supabase token template and your chosen Auth email provider. Test signup, resend, expired codes, recovery and Google callbacks in staging. Auth SMTP configuration is managed separately from the application's notification email provider.

### Provision the first administrator

Create an email/password identity using trusted Supabase Auth administration first. Then provision the admin profile using trusted SQL, replacing both placeholders. This is an operator-only action, not a public endpoint.

```sql
begin;
do $$
declare identity_id uuid;
begin
  select id into identity_id from auth.users
    where email = 'admin@example.com' for update;
  if identity_id is null then
    raise exception 'Create the Auth identity first';
  end if;
  insert into public.admins(id, name, email)
    values(identity_id, 'Administrator', '');
end;
$$;
commit;
```

The profile trigger copies the Auth email. An identity already registered as a customer cannot also become an admin. This example is for first-time provisioning, not repeated execution or conversion of existing identities.

### Run locally

```bash
bun run dev
```

Open [http://localhost:3000](http://localhost:3000) for the storefront and [http://localhost:3000/cms/login](http://localhost:3000/cms/login) for the CMS. Create categories, products, receiving accounts and delivery rates before testing a complete order.

## Deployment

```mermaid
flowchart LR
    A[GitHub repository] --> B[Vercel build and deployment]
    B --> C[Next.js application]
    C --> D[Hosted Supabase]
    C --> E[Cloudinary CDN and API]
    D --> F[Scheduled email invocation]
    F --> C
    C --> G[Notification email provider]
```

1. Apply and verify database migrations against the intended hosted Supabase project.
2. Import the repository into Vercel and configure the appropriate environment variables for preview and production.
3. Build the application using `bun run build`; deploy only after successful checks.
4. Configure production callback allowlists, Auth email delivery, Cloudinary settings and HTTPS origin.
5. If notification emails are enabled, review `supabase/cms-notification-email-cron.sql`, configure Vault and the corresponding worker secret, then enable scheduling.
6. Run end-to-end smoke tests for signup, login, catalog, commission quotation/acceptance, checkout, payment verification, receipt download, notifications and live analytics.

Choose hosting regions with network latency to customers and the database in mind. Preview deployments should use isolated data where possible; avoid pointing destructive tests at production.

## Testing and quality

The repository includes Bun tests, Node test runner suites, React UI tests, mocked API/media tests and PostgreSQL behavior tests using PGlite. The following commands are declared in `package.json`:

```bash
bun run lint
bun run format:check
bun run build
bun run db:types
bun run test:auth
bun run test:catalog
bun run test:bag
bun run test:loader
bun run test:sounds
bun run test:favorites
bun run test:custom-requests
bun run test:orders
bun run test:cms
bun run test:notifications
bun run test:onboarding
bun run test:reels
bun run test:live-visitors
```

The CMS HTTP integration test requires a locally configured build and free ports 3011 and 54329. Example PowerShell setup:

```powershell
$env:NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54329'
$env:NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_local_test_only'
bun run build
bun run test:cms:http
Remove-Item Env:NEXT_PUBLIC_SUPABASE_URL
Remove-Item Env:NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
```

Rebuild with the correct environment afterward. PGlite tests do not establish multi-connection PostgreSQL locking behavior, and mocked tests do not establish real provider delivery. Verify concurrency, real uploads, private downloads, browser compatibility and email delivery separately in staging. No test pass status is asserted here.

## Performance engineering and operational considerations

Implemented mechanisms include a tagged 30-second server-side catalog cache, query caching and invalidation, batched catalog reads, Cloudinary image transformations, loading states, and bounded analytics cleanup. These are useful optimizations, not a guarantee of a particular page speed.

When investigating slow production rendering or data loading, measure time to first byte, LCP, INP, network waterfalls, cache hit rate, database query latency and JavaScript execution before changing architecture. Check image dimensions, hydration cost, cross-region requests, request duplication and expensive animations. Monitor polling load as traffic increases: with one visible client, a 20-second heartbeat can produce approximately three requests per minute before other analytics calls. A five-second CMS count poll can produce approximately twelve requests per active admin tab per minute.

Potential improvements (not claims of already shipped work):

- Establish automated performance budgets and production monitoring.
- Profile database queries and cache invalidation patterns under realistic traffic.
- Add staging concurrency tests for stock and verified payment transitions.
- Assess searchable/accessibility-friendly receipt output if needed.
- Add automated payment-provider reconciliation only if the business adopts a suitable integration.

## Source map and maintenance

| Concern | Source |
| --- | --- |
| Dependencies and scripts | [`package.json`](package.json) |
| Configuration | [`.env.example`](.env.example) |
| Database source of truth | [`supabase/migrations/`](supabase/migrations/) |
| Generated schema types | [`types/database.ts`](types/database.ts) |
| Catalog caching | [`lib/cms/catalog.ts`](lib/cms/catalog.ts) |
| CMS API dispatch and invalidation | [`app/api/cms/[...path]/route.ts`](app/api/cms/%5B...path%5D/route.ts) |
| Checkout RPC integration | [`app/api/checkout/route.ts`](app/api/checkout/route.ts) |
| Custom requests | [`app/api/custom-orders/route.ts`](app/api/custom-orders/route.ts) |
| Live visitor ingestion | [`components/shared/StorefrontPresence.tsx`](components/shared/StorefrontPresence.tsx) |
| Live visitor display | [`components/cms/CmsLiveVisitorCount.tsx`](components/cms/CmsLiveVisitorCount.tsx) |
| Notification updates | [`hooks/useCmsNotifications.ts`](hooks/useCmsNotifications.ts) |
| Receipt rendering and serialization | [`lib/cms/render-order-receipt.ts`](lib/cms/render-order-receipt.ts), [`lib/cms/receipt-pdf-file.ts`](lib/cms/receipt-pdf-file.ts) |
| Test suites | [`test/`](test/) |

When contributing, preserve existing business invariants, add migrations rather than editing applied migration history, regenerate types after schema changes, validate inputs at trust boundaries, update relevant tests and run formatting/lint/build checks. Keep secrets and real customer information out of fixtures and screenshots.

## Project information

**Developer:** [Kaito / nekokaito](https://github.com/nekokaito)

**Repository:** [nekokaito/tas-made](https://github.com/nekokaito/tas-made)

**Documentation baseline:** [`master` at `f736bcd`](https://github.com/nekokaito/tas-made/commit/f736bcd74e4741dc712845557c3476abd43e5abe). This README combines repository inspection and product context; production settings and runtime behavior require environment-specific verification. No license is asserted here; consult the repository owner for reuse permissions.

---

*Built for the small details that make handmade commerce personal.*
