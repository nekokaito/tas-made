"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpRight,
  Check,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Package,
  Pencil,
  RefreshCw,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { useCatalog, type Catalog } from "@/lib/use-catalog";
import { productSchema } from "@/lib/cms/product-schema";
import type { Product } from "@/types/product";

const currency = new Intl.NumberFormat("en-BD", {
  style: "currency",
  currency: "BDT",
});
async function api(url: string, options?: RequestInit) {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok)
    throw Object.assign(
      new Error(data.error || "Request failed. Please try again."),
      { status: response.status },
    );
  return data;
}

function ProductEditor({
  product,
  busy,
  error,
  onSave,
  onCancel,
}: {
  product: Product;
  busy: boolean;
  error: string;
  onSave: (product: Product) => void;
  onCancel: () => void;
}) {
  const [validation, setValidation] = useState("");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const parsed = productSchema.safeParse({
          ...product,
          name: form.get("name"),
          price: Number(form.get("price")),
          image: form.get("image"),
          description: form.get("description"),
          tags: String(form.get("tags"))
            .split(",")
            .map((tag) => tag.trim())
            .filter(Boolean),
          isBestSeller: form.get("bestSeller") === "on",
        });
        if (!parsed.success) {
          setValidation(parsed.error.issues[0].message);
          return;
        }
        setValidation("");
        onSave(parsed.data);
      }}
      className="mt-6 space-y-4"
    >
      <fieldset disabled={busy} className="space-y-4 disabled:opacity-60">
        <label className="block space-y-2 text-sm font-medium">
          Product name
          <Input
            name="name"
            defaultValue={product.name}
            required
            maxLength={160}
          />
        </label>
        <label className="block space-y-2 text-sm font-medium">
          Price (BDT)
          <Input
            name="price"
            type="number"
            min="0"
            max="10000000"
            step="0.01"
            defaultValue={product.price}
            required
          />
        </label>
        <label className="block space-y-2 text-sm font-medium">
          Image path
          <Input
            name="image"
            defaultValue={product.image}
            required
            maxLength={500}
          />
          <span className="block text-xs font-normal text-muted-foreground">
            Use an image in the public folder, for example /1.jpg.
          </span>
        </label>
        <label className="block space-y-2 text-sm font-medium">
          Description
          <textarea
            name="description"
            defaultValue={product.description}
            maxLength={5000}
            rows={4}
            className="w-full rounded-lg border bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <label className="block space-y-2 text-sm font-medium">
          Tags
          <Input
            name="tags"
            defaultValue={product.tags?.join(", ")}
            placeholder="Handmade, Gift, New"
          />
          <span className="block text-xs font-normal text-muted-foreground">
            Separate tags with commas.
          </span>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            name="bestSeller"
            type="checkbox"
            defaultChecked={product.isBestSeller}
            className="size-4 accent-[#77608e]"
          />
          Feature as a best seller
        </label>
      </fieldset>
      {(validation || error) && (
        <p role="alert" className="text-sm text-red-700">
          {validation || error}
        </p>
      )}
      <div className="flex justify-end gap-2 border-t pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={busy}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}

export default function CmsPage() {
  const client = useQueryClient();
  const catalog = useCatalog();
  const [session, setSession] = useState<{
    authenticated: boolean;
    configured: boolean;
  } | null>(null);
  const [sessionError, setSessionError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);
  const [revision, setRevision] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    api("/api/cms/session")
      .then(setSession)
      .catch((error) => setSessionError(error.message));
  }, []);
  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const password = new FormData(event.currentTarget).get("password");
    try {
      await api("/api/cms/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      setSession({ authenticated: true, configured: true });
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function mutate(product: Product, remove: boolean) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const data: Catalog = await api(`/api/cms/products/${product.id}`, {
        method: remove ? "DELETE" : "PUT",
        headers: { "Content-Type": "application/json", "If-Match": revision },
        body: remove ? undefined : JSON.stringify(product),
      });
      client.setQueryData(["catalog"], data);
      setEditing(null);
      setDeleting(null);
      setNotice(
        remove ? `${product.name} deleted.` : `${product.name} updated.`,
      );
    } catch (error) {
      setError((error as Error).message);
      if ((error as { status?: number }).status === 401) {
        setEditing(null);
        setDeleting(null);
        setSession({ authenticated: false, configured: true });
      }
    } finally {
      setBusy(false);
    }
  }
  function openProduct(product: Product, action: "edit" | "delete") {
    setError("");
    setRevision(catalog.data!.revision);
    if (action === "edit") setEditing(product);
    else setDeleting(product);
  }
  if (!session?.authenticated)
    return (
      <main className="grid min-h-screen place-items-center bg-[#f5f3f8] px-4 py-12 text-[#292336]">
        <div className="w-full max-w-md rounded-2xl border bg-white p-8 shadow-sm">
          <div className="mb-6 flex size-12 items-center justify-center rounded-xl bg-[#eee8f4]">
            <LockKeyhole className="size-5" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#77608e]">
            Tas Made / CMS
          </p>
          <h1 className="mt-2 text-2xl font-semibold">
            Your store, behind the scenes.
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Sign in to manage your product catalog.
          </p>
          {!session && !sessionError ? (
            <p role="status" className="mt-6 text-sm">
              Checking session…
            </p>
          ) : sessionError ? (
            <p role="alert" className="mt-6 text-red-700">
              {sessionError} Refresh the page to retry.
            </p>
          ) : !session?.configured ? (
            <p
              role="status"
              className="mt-6 rounded-lg bg-amber-50 p-4 text-sm leading-6 text-amber-900"
            >
              Set CMS_PASSWORD to a password of at least 12 characters in
              .env.local, then restart the server to enable the CMS.
            </p>
          ) : (
            <form onSubmit={signIn} className="mt-6 space-y-4">
              <label className="block space-y-2 text-sm font-medium">
                Admin password
                <Input
                  name="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  maxLength={1024}
                />
              </label>
              {error && (
                <p role="alert" className="text-sm text-red-700">
                  {error}
                </p>
              )}
              <Button className="w-full" disabled={busy}>
                {busy ? "Signing in…" : "Sign in"}
              </Button>
            </form>
          )}
          <Link
            href="/"
            className="mt-6 inline-block text-sm text-muted-foreground underline underline-offset-4"
          >
            Back to storefront
          </Link>
        </div>
      </main>
    );

  const products = catalog.data?.products || [];
  const visible = products.filter(
    (product) =>
      (filter === "all" || product.isBestSeller) &&
      `${product.name} ${product.id} ${product.tags?.join(" ") || ""}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <div className="min-h-screen bg-[#f7f6f9] text-[#292336] lg:grid lg:grid-cols-[230px_1fr]">
      <aside className="flex flex-col border-b bg-white p-6 lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r">
        <Link href="/cms" className="text-2xl font-semibold tracking-tight">
          tas made<span className="text-[#a58ab9]">.</span>
        </Link>
        <span className="mt-1 text-xs tracking-widest text-muted-foreground">
          STORE MANAGEMENT
        </span>
        <nav aria-label="CMS" className="mt-8">
          <Link
            href="/cms"
            aria-current="page"
            className="flex items-center gap-3 rounded-lg bg-[#eee8f4] px-3 py-3 text-sm font-semibold text-[#6c4c85]"
          >
            <Package className="size-4" />
            Products
          </Link>
        </nav>
        <div className="mt-6 space-y-3 lg:mt-auto">
          <Button variant="outline" asChild className="w-full">
            <Link href="/" target="_blank">
              View storefront
              <ArrowUpRight />
            </Link>
          </Button>
          <Button
            variant="ghost"
            className="w-full justify-start"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await api("/api/cms/session", { method: "DELETE" });
                setSession({ authenticated: false, configured: true });
                setError("");
              } catch (error) {
                setNotice((error as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <LogOut />
            Sign out
          </Button>
        </div>
      </aside>
      <main className="min-w-0 p-4 sm:p-8 lg:p-10">
        <div className="mb-8 flex items-center gap-2 text-xs text-muted-foreground">
          <LayoutDashboard className="size-4" />
          CMS <span>/</span> Products
        </div>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Products</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              A little care for every item in your store.
            </p>
          </div>
          <Button
            variant="outline"
            disabled={busy || catalog.isFetching}
            onClick={() => {
              setError("");
              void catalog.refetch();
            }}
          >
            <RefreshCw className={catalog.isFetching ? "animate-spin" : ""} />
            Reload products
          </Button>
        </div>
        <div className="my-8 grid gap-4 sm:grid-cols-3">
          {[
            { label: "Total products", value: products.length, icon: Package },
            {
              label: "Best sellers",
              value: products.filter((product) => product.isBestSeller).length,
              icon: Star,
            },
            { label: "Catalog", value: "Live", icon: Check },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="rounded-xl border bg-white p-5">
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                {label}
                <Icon className="size-4 text-[#9674ae]" />
              </div>
              <p className="mt-3 text-2xl font-semibold">{value}</p>
            </div>
          ))}
        </div>
        {notice && (
          <p
            role="status"
            className="mb-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800"
          >
            {notice}
          </p>
        )}
        {catalog.isError && (
          <p
            role="alert"
            className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            Could not refresh the catalog. Reload products to try again.
          </p>
        )}
        <section
          className="overflow-hidden rounded-xl border bg-white"
          aria-label="Product catalog"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b p-5">
            <div>
              <h2 className="font-semibold">
                Product catalog{" "}
                <span className="ml-2 rounded-full bg-[#eee8f4] px-2 py-1 text-xs text-[#6c4c85]">
                  {products.length}
                </span>
              </h2>
              <p className="mt-2 text-xs text-muted-foreground">
                Changes are saved to your storefront.
              </p>
            </div>
            <div className="flex w-full min-w-0 flex-col gap-2 sm:w-auto sm:flex-row">
              <div className="relative min-w-0 flex-1 sm:w-60">
                <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
                <Input
                  aria-label="Search product catalog"
                  placeholder="Search products…"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  className="pl-9"
                />
              </div>
              <select
                aria-label="Filter products"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                className="h-11 w-full min-w-0 rounded-lg border bg-white px-3 text-sm sm:h-10 sm:w-auto"
              >
                <option value="all">All products</option>
                <option value="best">Best sellers</option>
              </select>
            </div>
          </div>
          {visible.length > 0 && (
            <ul
              className="grid min-w-0 gap-3 bg-[#faf9fc] p-3 sm:grid-cols-2 md:hidden"
              aria-label="Products"
            >
              {visible.map((product) => (
                <li
                  key={product.id}
                  className="flex min-w-0 flex-col rounded-xl border bg-white p-4"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <Image
                      src={product.image}
                      alt=""
                      width={72}
                      height={88}
                      sizes="72px"
                      className="h-22 w-18 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-muted-foreground">
                        #{String(product.id).padStart(4, "0")}
                      </p>
                      <h3 className="mt-1 text-sm leading-5 font-semibold wrap-anywhere">
                        {product.name}
                      </h3>
                      <p className="mt-2 text-base font-semibold wrap-anywhere">
                        {currency.format(product.price)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {product.isBestSeller && (
                      <span className="rounded-full bg-[#eee8f4] px-2 py-1 text-xs text-[#6c4c85]">
                        Best seller
                      </span>
                    )}
                    {product.tags?.map((tag) => (
                      <span
                        key={tag}
                        className="max-w-full rounded-full bg-[#f5f3f8] px-2 py-1 text-xs text-muted-foreground wrap-anywhere"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <div className="mt-auto grid grid-cols-2 gap-2 pt-4">
                    <Button
                      variant="outline"
                      className="h-11 min-w-0"
                      aria-label={`Edit ${product.name} (${product.id})`}
                      onClick={() => openProduct(product, "edit")}
                    >
                      <Pencil />
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      className="h-11 min-w-0 border-red-100 text-red-600 hover:bg-red-50"
                      aria-label={`Delete ${product.name} (${product.id})`}
                      onClick={() => openProduct(product, "delete")}
                    >
                      <Trash2 />
                      Delete
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead className="bg-[#faf9fc] text-xs text-muted-foreground">
                <tr>
                  <th className="px-5 py-4 font-medium">Product</th>
                  <th className="px-5 py-4 font-medium">Price</th>
                  <th className="px-5 py-4 font-medium">Collection tags</th>
                  <th className="px-5 py-4 font-medium">Featured</th>
                  <th className="px-5 py-4 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {visible.map((product) => (
                  <tr key={product.id} className="hover:bg-[#faf9fc]">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <Image
                          src={product.image}
                          alt=""
                          width={48}
                          height={56}
                          className="h-14 w-12 rounded-lg object-cover"
                        />
                        <div>
                          <p className="max-w-64 font-medium">{product.name}</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            #{String(product.id).padStart(4, "0")}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 font-medium">
                      {currency.format(product.price)}
                    </td>
                    <td className="max-w-52 px-5 py-4 text-muted-foreground">
                      {product.tags?.join(", ") || "—"}
                    </td>
                    <td className="px-5 py-4">
                      {product.isBestSeller ? (
                        <span className="rounded-full bg-[#eee8f4] px-2 py-1 text-xs text-[#6c4c85]">
                          Best seller
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Edit ${product.name} (${product.id})`}
                          onClick={() => openProduct(product, "edit")}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-red-600 hover:bg-red-50"
                          aria-label={`Delete ${product.name} (${product.id})`}
                          onClick={() => openProduct(product, "delete")}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {visible.length === 0 && (
            <div role="status" className="px-6 py-16 text-center">
              <Package className="mx-auto mb-3 size-8 text-muted-foreground" />
              <p className="font-medium">
                {products.length
                  ? "No matching products"
                  : "Your catalog is empty"}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {products.length
                  ? "Try a different search or filter."
                  : "There are no products to manage."}
              </p>
            </div>
          )}
          <div className="border-t px-5 py-4 text-xs text-muted-foreground">
            Showing {visible.length} of {products.length} products
          </div>
        </section>
        <Dialog
          open={!!editing}
          onOpenChange={(open) => {
            if (!open && !busy) setEditing(null);
          }}
        >
          <DialogContent
            onEscapeKeyDown={(event) => {
              if (busy) event.preventDefault();
            }}
            onInteractOutside={(event) => {
              if (busy) event.preventDefault();
            }}
          >
            <DialogTitle className="text-xl font-semibold">
              Edit product
            </DialogTitle>
            <DialogDescription className="mt-2 text-sm text-muted-foreground">
              Update the details customers see in your store.
            </DialogDescription>
            {editing && (
              <ProductEditor
                key={editing.id}
                product={editing}
                busy={busy}
                error={error}
                onSave={(product) => void mutate(product, false)}
                onCancel={() => setEditing(null)}
              />
            )}
          </DialogContent>
        </Dialog>
        <AlertDialog
          open={!!deleting}
          onOpenChange={(open) => {
            if (!open && !busy) setDeleting(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogTitle className="text-xl font-semibold">
              Delete product?
            </AlertDialogTitle>
            <AlertDialogDescription className="mt-3 text-sm leading-6 text-muted-foreground">
              {deleting?.name} will be removed from your storefront. This cannot
              be undone.
            </AlertDialogDescription>
            {error && (
              <p role="alert" className="mt-3 text-sm text-red-700">
                {error}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <AlertDialogCancel asChild>
                <Button variant="outline" disabled={busy}>
                  Cancel
                </Button>
              </AlertDialogCancel>
              <Button
                variant="destructive"
                disabled={busy}
                onClick={() => deleting && void mutate(deleting, true)}
              >
                {busy ? "Deleting…" : "Delete product"}
              </Button>
            </div>
          </AlertDialogContent>
        </AlertDialog>
      </main>
    </div>
  );
}
