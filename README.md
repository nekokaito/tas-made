This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Product CMS

Open `/cms` to search, edit, update, and delete existing products. The CMS uses shadcn-style components built on the installed Radix primitives. It includes a password login, server validation, delete confirmation, and revision checks to prevent overwriting another editor's changes. Product creation and image uploads are outside this first version; images must already exist in `public`.

Add a private server variable to `.env.local`, then restart the development server:

```dotenv
CMS_PASSWORD=replace-with-a-long-unique-password
```

Use at least 12 characters. Never use a `NEXT_PUBLIC_` prefix for this password. Changing the password invalidates existing sessions. Sessions expire after eight hours; production requires HTTPS for the secure session cookie. Ten login attempts per minute are allowed per server process.

The existing `test/product.ts` catalog seeds the store until the first successful edit or deletion. Changes are saved atomically in `data/products.json` (ignored by Git), including an intentionally empty catalog. Back up this file. Optionally set `CMS_DATA_DIR` to an absolute directory on a persistent writable volume.

This storage implementation supports **one long-running Node.js server process**. A read-only, ephemeral, serverless, or multi-instance deployment needs shared database storage before using the CMS in production. Do not rely on the local file on Vercel. Concurrent requests within the supported single process are serialized, and stale edits receive a conflict response; reload products and reopen the editor to retry.

The products list, product details, new arrivals, related products, favorites, and custom-order references all read the shared catalog. Open storefront tabs refresh on focus. Existing bag items retain the product snapshot stored when added.

## Getting Started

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
