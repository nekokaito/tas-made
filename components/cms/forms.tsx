"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ImagePlus, Upload } from "lucide-react";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  slugify,
  PRODUCT_NAME_MAX_LENGTH,
  PRODUCT_DESCRIPTION_MAX_LENGTH,
} from "@/lib/cms/schemas";
import { cmsApi, type CmsList, type CmsRow } from "@/lib/cms/client";
import { readProductDraft, type ProductDraft } from "@/lib/cms/product-draft";
import { commitProductTags } from "@/lib/cms/product-tags";
import { ProductTags } from "./product-tags";
import { productImageError } from "@/lib/cms/product-image";
import { ProductImageCrop } from "./product-image-crop";
import SiteLoader from "@/components/shared/site-loader";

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
const text = (row: Record<string, unknown> | null, key: string) =>
  String(row?.[key] ?? "");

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
  draft = null,
  onDraftChange,
}: {
  section: string;
  row: CmsRow | null;
  busy: boolean;
  error: string;
  onSubmit: (data: FormData | Record<string, unknown>) => void;
  onCancel: () => void;
  draft?: ProductDraft | null;
  onDraftChange?: (draft: ProductDraft) => void;
}) {
  const categories = useQuery({
    queryKey: ["cms", "category-options"],
    queryFn: loadCategories,
    enabled: section === "products",
  });
  const values = draft?.values ?? row;
  const imageHintId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [tags, setTags] = useState<string[]>(() =>
    Array.isArray(values?.tags)
      ? values.tags.map(String)
      : text(values, "tags")
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
  );
  const [tagInput, setTagInput] = useState(text(values, "tag_input"));
  const [tagError, setTagError] = useState("");
  const [file, setFile] = useState<File | null>(draft?.file ?? null);
  const fileInput = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [draggingImage, setDraggingImage] = useState(false);
  const [imageError, setImageError] = useState("");
  const [cropSource, setCropSource] = useState<File | null>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const image = text(row, "image_url");
  useEffect(() => {
    const url = file ? URL.createObjectURL(file) : image;
    if (imageRef.current) imageRef.current.src = url;
    return () => {
      if (file) URL.revokeObjectURL(url);
    };
  }, [file, image]);
  const [name, setName] = useState(text(values, "name"));
  const [slug, setSlug] = useState(text(row, "slug"));
  const [action, setAction] = useState(
    section === "custom-orders"
      ? "quoted"
      : section === "orders"
        ? ""
        : "verified",
  );
  const changeTags = (nextTags: string[], input: string, error = "") => {
    setTags(nextTags);
    setTagInput(input);
    setTagError(error);
    if (onDraftChange && formRef.current) {
      const form = new FormData(formRef.current);
      form.set("tags", nextTags.join(","));
      form.set("tag_input", input);
      onDraftChange(readProductDraft(form, file));
    }
  };
  const selectImage = (files: File[]) => {
    if (busy) return;
    const error = productImageError(files);
    setImageError(error);
    // Keep the File in state for both picker and drop selections. Clearing the
    // native input prevents an older picker selection from overwriting a drop.
    if (fileInput.current) fileInput.current.value = "";
    if (error) return;
    setCropSource(files[0]);
  };
  const applyImageCrop = (next: File) => {
    setFile(next);
    setCropSource(null);
    if (onDraftChange && formRef.current) {
      const form = new FormData(formRef.current);
      form.delete("image");
      onDraftChange(readProductDraft(form, next));
    }
  };
  return (
    <form
      ref={formRef}
      className="mt-6 space-y-4"
      onChange={(event) => {
        if (!onDraftChange) return;
        const target = event.target;
        if (
          target instanceof HTMLInputElement &&
          ["tag_input", "image"].includes(target.name)
        )
          return;
        onDraftChange(
          readProductDraft(new FormData(event.currentTarget), file),
        );
      }}
      onSubmit={(event) => {
        event.preventDefault();
        if (cropSource) return;
        const form = new FormData(event.currentTarget);
        let data: Record<string, unknown>;
        switch (section) {
          case "products": {
            const committed = commitProductTags(tags, tagInput);
            if (committed.error) {
              setTagError(committed.error);
              return;
            }
            data = {
              name: form.get("name"),
              category_id: form.get("category_id"),
              description: form.get("description"),
              price: Number(form.get("price")),
              stock: Number(form.get("stock")),
              tags: committed.tags,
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
                defaultValue={text(values, "category_id")}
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
              <SiteLoader label="Loading categories…" compact />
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
                  defaultValue={text(values, "price")}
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
                  defaultValue={values ? text(values, "stock") : "0"}
                />
              </Field>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium">Product image</p>
              <label
                className={`group relative flex cursor-pointer flex-col items-center gap-4 rounded-2xl border-2 border-dashed p-5 text-center transition-colors hover:border-[#9575ad] hover:bg-[#f4eef9] focus-within:border-[#9575ad] focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 sm:flex-row sm:text-left ${draggingImage ? "border-[#9575ad] bg-[#efe5f7] ring-2 ring-[#d8cce4]" : "border-[#d8cce4] bg-[#faf7fd]"}`}
                onDragEnter={(event) => {
                  if (!event.dataTransfer.types.includes("Files")) return;
                  event.preventDefault();
                  event.stopPropagation();
                  if (busy) return;
                  dragDepth.current++;
                  setDraggingImage(true);
                }}
                onDragOver={(event) => {
                  if (!event.dataTransfer.types.includes("Files")) return;
                  event.preventDefault();
                  event.stopPropagation();
                  event.dataTransfer.dropEffect = busy ? "none" : "copy";
                }}
                onDragLeave={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  dragDepth.current = Math.max(0, dragDepth.current - 1);
                  if (!dragDepth.current) setDraggingImage(false);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  dragDepth.current = 0;
                  setDraggingImage(false);
                  selectImage(Array.from(event.dataTransfer.files));
                }}
              >
                <input
                  ref={fileInput}
                  name="image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  required={!row && !file}
                  aria-label={
                    file || image
                      ? "Replace product image"
                      : "Upload product image"
                  }
                  aria-describedby={`${imageHintId}${imageError ? ` ${imageHintId}-error` : ""}`}
                  aria-invalid={!!imageError}
                  className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                  onChange={(event) => {
                    const files = Array.from(event.target.files || []);
                    if (files.length) selectImage(files);
                  }}
                />
                {file || image ? (
                  <Image
                    ref={imageRef}
                    src={image || "/placeholder.svg"}
                    alt="Product image preview"
                    width={112}
                    height={112}
                    unoptimized
                    className="size-28 shrink-0 rounded-xl border border-[#e7dfee] bg-white object-cover shadow-sm"
                  />
                ) : (
                  <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl border border-[#e7dfee] bg-white text-[#88709d] shadow-sm">
                    <ImagePlus size={28} strokeWidth={1.5} aria-hidden="true" />
                  </span>
                )}
                <span className="min-w-0 space-y-2">
                  <span className="block text-sm font-semibold text-[#493657]">
                    {draggingImage
                      ? "Drop your image here"
                      : file || image
                        ? "Your product photo"
                        : "Add a product photo"}
                  </span>
                  <span className="block break-all text-xs leading-relaxed text-muted-foreground">
                    {file ? (
                      <>Selected image: {file.name}</>
                    ) : image ? (
                      "Choose a new photo to replace this image."
                    ) : (
                      "Choose a clear photo that shows your handmade details."
                    )}
                  </span>
                  {file && (
                    <span className="block text-xs text-muted-foreground">
                      {(file.size / 1024 / 1024).toFixed(2)} MiB selected
                    </span>
                  )}
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#ddd0e7] bg-white px-4 py-2 text-xs font-medium text-[#6f5085] shadow-sm group-hover:border-[#bca4cf]">
                    <Upload size={14} aria-hidden="true" />
                    {file || image ? "Replace image" : "Browse files"}
                  </span>
                </span>
              </label>
              <p
                id={imageHintId}
                className="text-xs leading-relaxed text-muted-foreground"
              >
                Drag and drop one image, or browse files. JPEG, PNG or WebP · Up
                to 4 MiB. Choose your own 1000 × 1000 crop before uploading. The
                current image stays until changes are saved.
              </p>
              {imageError && (
                <p
                  id={`${imageHintId}-error`}
                  role="alert"
                  className="text-sm text-red-700"
                >
                  {imageError}
                </p>
              )}
            </div>
            <Field
              title={`Description (max ${PRODUCT_DESCRIPTION_MAX_LENGTH} characters)`}
            >
              <textarea
                className={control}
                name="description"
                rows={4}
                maxLength={PRODUCT_DESCRIPTION_MAX_LENGTH}
                defaultValue={text(values, "description")}
              />
            </Field>
            <ProductTags
              tags={tags}
              input={tagInput}
              error={tagError}
              onChange={changeTags}
            />
            <Check
              name="bestseller"
              title="Feature as a best seller"
              checked={!!values?.bestseller}
            />
            <Check
              name="is_active"
              title="Active product"
              checked={values ? !!values.is_active : true}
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
                    <option value="personal">Personal</option>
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
            <Field title={section === "orders" ? "Order status" : "Decision"}>
              <select
                className={control}
                value={action}
                onChange={(event) => setAction(event.target.value)}
                required={section === "orders"}
              >
                {section === "custom-orders" ? (
                  <>
                    <option value="quoted">
                      {row?.is_product_request
                        ? "Approve and send quote"
                        : "Issue quote"}
                    </option>
                    <option value="rejected">Reject request</option>
                  </>
                ) : section === "orders" ? (
                  <>
                    <option value="" disabled>
                      Select a status
                    </option>
                    <option value="completed">Mark delivered</option>
                    <option value="not_completed">Cancel order</option>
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
            {(section !== "orders" || action === "not_completed") && (
              <Field
                title={
                  section === "orders"
                    ? "Cancellation reason (required)"
                    : action === "rejected"
                      ? "Reason (required)"
                      : section === "custom-orders"
                        ? "Review note for customer (optional)"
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
            )}
            {section === "payments" && action === "verified" && (
              <Check
                name="confirmed"
                title="I independently checked the provider transaction history and matched the receiver, sender, transaction ID, reference, and full order amount."
                required
              />
            )}
            {section === "orders" && (
              <p className="text-xs leading-5 text-muted-foreground">
                Verify the full payment before marking an order delivered.
                Resolve any verified payment on a cancelled order manually.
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
          {onDraftChange || section === "orders" ? "Close" : "Cancel"}
        </Button>
        <Button
          type="submit"
          disabled={
            busy ||
            (section === "orders" && !action) ||
            (section === "products" &&
              (!categories.data?.length || categories.isError))
          }
        >
          {busy ? "Saving…" : "Save changes"}
        </Button>
      </div>
      {cropSource && (
        <ProductImageCrop
          file={cropSource}
          onConfirm={applyImageCrop}
          onCancel={() => setCropSource(null)}
        />
      )}
    </form>
  );
}
