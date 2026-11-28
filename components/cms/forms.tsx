"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  slugify,
  PRODUCT_NAME_MAX_LENGTH,
  PRODUCT_DESCRIPTION_MAX_LENGTH,
} from "@/lib/cms/schemas";
import { cmsApi, type CmsList, type CmsRow } from "./client";

const control =
  "min-h-10 w-full rounded-lg border bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
function Field({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-2 text-sm font-medium">
      <span>{title}</span>
      {children}
    </label>
  );
}
function Check({
  name,
  title,
  checked = false,
  required = false,
}: {
  name: string;
  title: string;
  checked?: boolean;
  required?: boolean;
}) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input
        className="mt-1 size-4 shrink-0 accent-[#77608e]"
        type="checkbox"
        name={name}
        defaultChecked={checked}
        required={required}
      />
      <span>{title}</span>
    </label>
  );
}
const text = (row: CmsRow | null, key: string) => String(row?.[key] ?? "");

async function loadCategories() {
  const rows: CmsRow[] = [];
  for (let page = 1; ; page++) {
    const data = await cmsApi<CmsList>(
      `categories?pageSize=100&sort=name&page=${page}`,
    );
    rows.push(...data.rows);
    if (rows.length >= data.total || !data.rows.length) return rows;
  }
}

export function CmsForm({
  section,
  row,
  busy,
  error,
  onSubmit,
  onCancel,
}: {
  section: string;
  row: CmsRow | null;
  busy: boolean;
  error: string;
  onSubmit: (data: FormData | Record<string, unknown>) => void;
  onCancel: () => void;
}) {
  const categories = useQuery({
    queryKey: ["cms", "category-options"],
    queryFn: loadCategories,
    enabled: section === "products",
  });
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);
  const [name, setName] = useState(text(row, "name"));
  const [slug, setSlug] = useState(text(row, "slug"));
  const [action, setAction] = useState(
    section === "custom-orders"
      ? "quoted"
      : section === "orders"
        ? "completed"
        : "verified",
  );
  const image = preview || text(row, "image_url");
  return (
    <form
      className="mt-6 space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        let data: Record<string, unknown>;
        switch (section) {
          case "products": {
            data = {
              name: form.get("name"),
              category_id: form.get("category_id"),
              description: form.get("description"),
              price: Number(form.get("price")),
              stock: Number(form.get("stock")),
              tags: String(form.get("tags"))
                .split(",")
                .map((tag) => tag.trim())
                .filter(Boolean),
              bestseller: form.has("bestseller"),
              is_active: form.has("is_active"),
              ...(row ? { updated_at: row.updated_at } : {}),
            };
            const payload = new FormData();
            payload.set("data", JSON.stringify(data));
            if (file) payload.set("image", file);
            onSubmit(payload);
            return;
          }
          case "categories":
            data = { name: form.get("name"), slug: form.get("slug") };
            break;
          case "payment-methods":
            data = {
              provider: form.get("provider"),
              account_name: form.get("account_name"),
              account_number: form.get("account_number"),
              account_type: form.get("account_type"),
              is_active: form.has("is_active"),
            };
            break;
          case "users":
            data = {
              is_blocked: !row?.is_blocked,
              reason: form.get("reason") || "",
            };
            break;
          case "custom-orders":
            data = {
              status: action,
              quoted_price:
                action === "quoted" ? Number(form.get("quoted_price")) : null,
              admin_note: form.get("reason") || "",
            };
            break;
          case "orders":
            data = { status: action, reason: form.get("reason") || "" };
            break;
          case "payments":
            data = {
              status: action,
              reason: form.get("reason") || "",
              confirmed: form.has("confirmed"),
            };
            break;
          case "profile":
            data = { name: form.get("name"), phone: form.get("phone") || "" };
            break;
          default:
            return;
        }
        onSubmit(data);
      }}
    >
      <fieldset disabled={busy} className="space-y-4 disabled:opacity-60">
        {["products", "categories", "profile"].includes(section) && (
          <Field
            title={
              section === "products"
                ? `Name (max ${PRODUCT_NAME_MAX_LENGTH} characters)`
                : "Name"
            }
          >
            <Input
              name="name"
              required
              maxLength={section === "products" ? PRODUCT_NAME_MAX_LENGTH : 160}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (section === "categories" && !row)
                  setSlug(slugify(event.target.value));
              }}
            />
          </Field>
        )}
        {section === "categories" && (
          <Field title="Slug">
            <Input
              name="slug"
              required
              maxLength={180}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              value={slug}
              onChange={(event) => setSlug(event.target.value)}
            />
          </Field>
        )}
        {section === "products" && (
          <>
            <Field title="Category">
              <select
                className={control}
                name="category_id"
                required
                defaultValue={text(row, "category_id")}
                disabled={categories.isPending || categories.isError}
              >
                <option value="">Choose a category</option>
                {categories.data?.map((category) => (
                  <option key={category.id} value={category.id}>
                    {text(category, "name")}
                  </option>
                ))}
              </select>
            </Field>
            {categories.isPending && (
              <p role="status" className="text-sm">
                Loading categories…
              </p>
            )}
            {categories.isError && (
              <div role="alert" className="text-sm text-red-700">
                Could not load categories.{" "}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void categories.refetch()}
                >
                  Retry
                </Button>
              </div>
            )}
            {categories.data?.length === 0 && (
              <p role="status" className="text-sm text-amber-900">
                Create a category before adding a product.
              </p>
            )}
            <div className="grid grid-cols-2 gap-4">
              <Field title="Price (BDT)">
                <Input
                  name="price"
                  type="number"
                  min="0"
                  max="99999999.99"
                  step="0.01"
                  required
                  defaultValue={text(row, "price")}
                />
              </Field>
              <Field title="Stock">
                <Input
                  name="stock"
                  type="number"
                  min="0"
                  max="2147483647"
                  step="1"
                  required
                  defaultValue={row ? text(row, "stock") : "0"}
                />
              </Field>
            </div>
            <Field title="Product image">
              <Input
                name="image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                required={!row}
                onChange={(event) => {
                  const next = event.target.files?.[0] || null;
                  setFile(next);
                  setPreview(next ? URL.createObjectURL(next) : "");
                }}
              />
            </Field>
            <p className="text-xs text-muted-foreground">
              One JPEG, PNG, or WebP image, up to 4 MiB. The current image stays
              until changes are saved.
            </p>
            {image && (
              <Image
                src={image}
                alt="Product image preview"
                width={200}
                height={180}
                unoptimized
                className="h-40 w-full rounded-lg object-contain bg-[#faf9fc]"
              />
            )}
            <Field
              title={`Description (max ${PRODUCT_DESCRIPTION_MAX_LENGTH} characters)`}
            >
              <textarea
                className={control}
                name="description"
                rows={4}
                maxLength={PRODUCT_DESCRIPTION_MAX_LENGTH}
                defaultValue={text(row, "description")}
              />
            </Field>
            <Field title="Tags (separate with commas)">
              <Input
                name="tags"
                defaultValue={
                  Array.isArray(row?.tags) ? row.tags.join(", ") : ""
                }
              />
            </Field>
            <Check
              name="bestseller"
              title="Feature as a best seller"
              checked={!!row?.bestseller}
            />
            <Check
              name="is_active"
              title="Active product"
              checked={row ? !!row.is_active : true}
            />
          </>
        )}
        {section === "payment-methods" && (
          <>
            <Field title="Provider">
              <select
                name="provider"
                className={control}
                defaultValue={text(row, "provider") || "bkash"}
              >
                {row ? (
                  <option value={text(row, "provider")}>
                    {text(row, "provider")}
                  </option>
                ) : (
                  <>
                    <option value="bkash">bKash</option>
                    <option value="nagad">Nagad</option>
                  </>
                )}
              </select>
            </Field>
            <Field title="Account name">
              <Input
                name="account_name"
                required
                maxLength={160}
                defaultValue={text(row, "account_name")}
              />
            </Field>
            <Field title="Account number">
              <Input
                name="account_number"
                type="tel"
                required
                pattern="01[3-9][0-9]{8}"
                maxLength={11}
                readOnly={!!row}
                defaultValue={text(row, "account_number")}
              />
            </Field>
            <Field title="Account type">
              <select
                name="account_type"
                className={control}
                defaultValue={text(row, "account_type") || "merchant"}
              >
                {row ? (
                  <option value={text(row, "account_type")}>
                    {text(row, "account_type")}
                  </option>
                ) : (
                  <>
                    <option value="merchant">Merchant</option>
                    <option value="business">Business</option>
                  </>
                )}
              </select>
            </Field>
            {row && (
              <p className="text-xs text-muted-foreground">
                To change a receiving number or provider, deactivate this
                account and create a new one.
              </p>
            )}
            <Check
              name="is_active"
              title="Active receiving account"
              checked={row ? !!row.is_active : true}
            />
          </>
        )}
        {section === "profile" && (
          <>
            <Field title="Email">
              <Input type="email" readOnly value={text(row, "email")} />
            </Field>
            <Field title="Phone">
              <Input
                name="phone"
                type="tel"
                maxLength={30}
                defaultValue={text(row, "phone")}
              />
            </Field>
          </>
        )}
        {section === "users" && (
          <>
            <p className="text-sm">
              {row?.is_blocked ? "Unblock" : "Block"} {text(row, "name")}?{" "}
              {row?.is_blocked
                ? "They will regain access to protected customer operations."
                : "They will lose access to protected customer operations."}
            </p>
            {!row?.is_blocked && (
              <Field title="Blocking reason">
                <textarea
                  className={control}
                  name="reason"
                  rows={3}
                  required
                  maxLength={5000}
                />
              </Field>
            )}
            <Check
              name="confirm"
              title="I confirm this customer access change."
              required
            />
          </>
        )}
        {["custom-orders", "orders", "payments"].includes(section) && (
          <>
            <Field title="Decision">
              <select
                className={control}
                value={action}
                onChange={(event) => setAction(event.target.value)}
              >
                {section === "custom-orders" ? (
                  <>
                    <option value="quoted">Issue quote</option>
                    <option value="rejected">Reject request</option>
                  </>
                ) : section === "orders" ? (
                  <>
                    <option value="completed">Complete order</option>
                    <option value="not_completed">Not completed</option>
                  </>
                ) : (
                  <>
                    <option value="verified">Verify payment</option>
                    <option value="rejected">Reject payment</option>
                  </>
                )}
              </select>
            </Field>
            {section === "custom-orders" && action === "quoted" && (
              <Field title="Quoted price (BDT)">
                <Input
                  name="quoted_price"
                  type="number"
                  min="0"
                  max="99999999.99"
                  step="0.01"
                  required
                />
              </Field>
            )}
            <Field
              title={
                action === "rejected" || action === "not_completed"
                  ? "Reason (required)"
                  : "Note (optional)"
              }
            >
              <textarea
                className={control}
                name="reason"
                rows={3}
                maxLength={5000}
                required={action === "rejected" || action === "not_completed"}
              />
            </Field>
            {section === "payments" && action === "verified" && (
              <Check
                name="confirmed"
                title="I independently checked the provider transaction history and matched the receiver, sender, transaction ID, reference, and full order amount."
                required
              />
            )}
            {section === "orders" && (
              <p className="text-xs leading-5 text-muted-foreground">
                Completion requires full verified payment. A closed order cannot
                be reopened here. Paid unsuccessful orders need manual
                resolution.
              </p>
            )}
            {section === "custom-orders" && (
              <p className="text-xs text-muted-foreground">
                The customer must accept a quote before ordering.
              </p>
            )}
            <Check name="confirm" title="I confirm this decision." required />
          </>
        )}
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      {busy && (
        <p role="status" className="text-sm text-muted-foreground">
          {section === "products" && file
            ? "Uploading image and saving product…"
            : "Saving changes…"}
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
        <Button
          type="submit"
          disabled={
            busy ||
            (section === "products" &&
              (!categories.data?.length || categories.isError))
          }
        >
          {busy ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
