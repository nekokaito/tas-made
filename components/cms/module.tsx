"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ReferenceImageViewer } from "./reference-image-viewer";
import SiteLoader from "@/components/shared/site-loader";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ToggleLeft,
  ToggleRight,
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
import { CmsForm } from "./forms";
import { CustomerThumbnail } from "./customer-thumbnail";
import { RequestCustomer } from "./request-customer";
import { CustomRequestStatus } from "./custom-request-status";
import { RequestProduct } from "./request-product";
import { CustomRequestCards } from "./custom-request-cards";
import CustomRequestThumbnail from "./CustomRequestThumbnail";
import { CustomerCards } from "./customer-cards";
import PaymentCards from "@/components/cms/PaymentCards";
import PaymentOrderLink from "@/components/cms/PaymentOrderLink";
import PaymentSender from "@/components/cms/PaymentSender";
import PaymentStatus from "@/components/cms/PaymentStatus";
import OrderCustomer from "@/components/cms/OrderCustomer";
import OrderCards from "@/components/cms/OrderCards";
import DownloadReceiptButton from "@/components/orders/DownloadReceiptButton";
import OrderStatus from "@/components/cms/OrderStatus";
import {
  ApiError,
  cmsApi,
  requestProductCode,
  currency,
  display,
  label,
  labels,
  orderStatusLabel,
  type CmsDetail,
  type CmsList,
  type CmsRow,
} from "@/lib/cms/client";
import type { Json } from "@/types/database";
import type { ProductDraft } from "@/lib/cms/product-draft";

const columns: Record<string, string[]> = {
  products: [
    "product_code",
    "image_url",
    "name",
    "price",
    "stock",
    "bestseller",
    "is_active",
  ],
  categories: ["name", "slug"],
  users: ["image_url", "name", "email", "phone", "is_blocked", "created_at"],
  "custom-orders": [
    "product_code",
    "reference_image_public_id",
    "title",
    "requested_by",
    "status",
    "quoted_price",
    "created_at",
  ],
  orders: [
    "order_number",
    "customer_name",
    "total_amount",
    "status",
    "created_at",
  ],
  payments: [
    "provider",
    "order_number",
    "sender_number",
    "transaction_id",
    "amount",
    "status",
    "created_at",
  ],
  "payment-methods": [
    "provider",
    "account_name",
    "account_number",
    "account_type",
    "is_active",
  ],
  notifications: ["title", "message", "is_read", "created_at"],
};
const filters: Record<string, string[]> = {
  products: ["active", "archived", "bestseller", "in_stock", "out_of_stock"],
  users: ["active", "blocked"],
  "custom-orders": [
    "pending",
    "quoted",
    "rejected",
    "accepted",
    "declined",
    "ordered",
  ],
  orders: ["pending", "completed", "not_completed"],
  payments: ["pending", "verified", "rejected"],
  "payment-methods": ["active", "inactive"],
};
const detailKeys = [
  "product_code",
  "name",
  "email",
  "phone",
  "title",
  "description",
  "order_number",
  "customer_name",
  "customer_phone",
  "delivery_address",
  "provider",
  "account_name",
  "account_number",
  "account_type",
  "receiver_number",
  "sender_number",
  "transaction_id",
  "amount",
  "subtotal",
  "delivery_charge",
  "total_amount",
  "price",
  "stock",
  "tags",
  "bestseller",
  "is_active",
  "status",
  "quoted_price",
  "admin_note",
  "status_reason",
  "rejection_reason",
  "is_blocked",
  "block_reason",
  "blocked_at",
  "created_at",
  "updated_at",
  "reviewed_at",
  "accepted_at",
  "verified_at",
];

function Failure({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
    >
      <p>{error.message}</p>
      <div className="mt-3 flex gap-2">
        <Button variant="outline" onClick={retry}>
          Retry
        </Button>
        {error instanceof ApiError && [401, 403].includes(error.status) && (
          <Button asChild>
            <Link href="/cms/login">Sign in</Link>
          </Button>
        )}
      </div>
    </div>
  );
}

function Details({
  row,
  related,
  section,
}: {
  row: CmsRow;
  related?: Record<string, Json>;
  section: string;
}) {
  return (
    <div className="mt-5 space-y-5">
      {section === "users" ? (
        <CustomerThumbnail imageUrl={row.image_url} />
      ) : (
        typeof row.image_url === "string" && (
          <Image
            src={row.image_url.replace(
              "/image/upload/",
              "/image/upload/f_auto,q_auto,w_600/",
            )}
            alt={String(row.name || "Product")}
            width={400}
            height={240}
            unoptimized
            className="h-48 w-full rounded-lg object-contain"
          />
        )
      )}
      {section === "custom-orders" && row.reference_image_public_id && (
        <ReferenceImageViewer key={row.id} requestId={row.id} />
      )}
      {section === "custom-orders" && (
        <section className="space-y-3 rounded-lg border p-4">
          <h3 className="font-semibold">Requested by</h3>
          <RequestCustomer
            customer={related?.customer}
            ordered={row.status === "ordered"}
          />
        </section>
      )}
      {section === "custom-orders" && row.reference_product_id && (
        <RequestProduct product={related?.product} />
      )}
      <dl className="grid gap-3 text-sm">
        {detailKeys
          .filter(
            (key) =>
              row[key] !== null &&
              row[key] !== undefined &&
              (section !== "orders" || key !== "customer_phone"),
          )
          .map((key) => (
            <div key={key} className="grid gap-1 sm:grid-cols-[150px_1fr]">
              <dt className="text-muted-foreground">
                {key === "product_code"
                  ? "Product ID"
                  : section === "payments" && key === "sender_number"
                    ? "Sent by"
                    : section === "orders" && key === "customer_name"
                      ? "Customer"
                      : section === "orders" && key === "status_reason"
                        ? "Cancellation reason"
                        : label(key)}
              </dt>
              <dd className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]">
                {section === "custom-orders" && key === "status" ? (
                  <CustomRequestStatus status={row[key]} />
                ) : section === "custom-orders" && key === "product_code" ? (
                  display(requestProductCode(row, related?.product), key)
                ) : section === "payments" && key === "sender_number" ? (
                  <PaymentSender payment={row} />
                ) : section === "payments" && key === "status" ? (
                  <PaymentStatus status={row[key]} />
                ) : section === "orders" && key === "customer_name" ? (
                  <OrderCustomer order={row} profile={related?.customer} />
                ) : section === "orders" && key === "status" ? (
                  <OrderStatus status={row[key]} />
                ) : (
                  display(row[key], key)
                )}
              </dd>
            </div>
          ))}
      </dl>
      {related &&
        Object.entries(related).map(([key, value]) => {
          if (
            (section === "custom-orders" &&
              ["customer", "product"].includes(key)) ||
            (section === "orders" && key === "customer")
          )
            return null;
          const records = Array.isArray(value)
            ? value
            : value && typeof value === "object"
              ? [value]
              : [];
          return (
            <section key={key} className="border-t pt-4">
              <h3 className="font-semibold">
                {label(key)}
                {section === "users" ? " (latest 20)" : ""}
              </h3>
              {!records.length && (
                <p className="mt-2 text-sm text-muted-foreground">
                  No records.
                </p>
              )}
              {records.map((record, index) => {
                if (
                  !record ||
                  typeof record !== "object" ||
                  Array.isArray(record)
                )
                  return null;
                const fields = [
                  ...detailKeys,
                  "item_name",
                  "quantity",
                  "unit_price",
                ];
                return (
                  <dl
                    key={index}
                    className="mt-3 space-y-2 rounded-lg border p-3 text-sm"
                  >
                    {record.custom_order_id && (
                      <div className="text-xs text-[#77608e]">Custom item</div>
                    )}
                    {record.product_id && (
                      <div className="text-xs text-[#77608e]">Regular item</div>
                    )}
                    {fields
                      .filter(
                        (field) =>
                          record[field] !== undefined && record[field] !== null,
                      )
                      .map((field) => (
                        <div
                          key={field}
                          className="flex flex-wrap justify-between gap-2"
                        >
                          <dt className="text-muted-foreground">
                            {label(field)}
                          </dt>
                          <dd className="max-w-full [overflow-wrap:anywhere]">
                            {section === "payments" &&
                            key === "order" &&
                            field === "order_number" ? (
                              <PaymentOrderLink orderNumber={record[field]} />
                            ) : key === "payments" && field === "status" ? (
                              <PaymentStatus status={record[field]} />
                            ) : field === "status" &&
                              (key === "orders" ||
                                (section === "payments" && key === "order")) ? (
                              <OrderStatus status={record.status} />
                            ) : (
                              display(record[field], field)
                            )}
                          </dd>
                        </div>
                      ))}
                  </dl>
                );
              })}
            </section>
          );
        })}
    </div>
  );
}

function Dashboard({ analytics = false }: { analytics?: boolean }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const query = useQuery({
    queryKey: ["cms", "metrics", from, to],
    queryFn: () =>
      cmsApi<{
        metrics: Record<string, number>;
        range: { from: string; to: string };
      }>(
        `dashboard?${new URLSearchParams({ ...(from && { from }), ...(to && { to }) })}`,
      ),
  });
  const names: Record<string, string> = {
    customers: "Registered customers",
    active_products: "Active products",
    pending_orders: "Pending orders",
    completed_orders: "Delivered orders",
    not_completed_orders: "Cancelled orders",
    pending_requests: "Pending custom requests",
    pending_payments: "Payments awaiting verification",
    paid_unsuccessful_orders: "Paid cancelled orders · manual resolution",
    page_views: "Page views · selected dates",
    sessions: "Approximate unique sessions · selected dates",
    verified_gross_receipts: "Verified gross receipts (BDT) · selected dates",
  };
  return (
    <div className="mt-6 space-y-5">
      <div className="flex flex-wrap gap-3 rounded-xl border bg-white p-4">
        <label className="space-y-2 text-sm">
          From (Dhaka)
          <Input
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
        </label>
        <label className="space-y-2 text-sm">
          Through (Dhaka)
          <Input
            type="date"
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
        </label>
        <p className="basis-full text-xs text-muted-foreground">
          Traffic and receipts default to the last 30 days. Management counts
          show all current records.
        </p>
        {query.data && (
          <p className="basis-full text-xs text-muted-foreground">
            Reporting range: {display(query.data.range.from, "created_at")} to{" "}
            {display(query.data.range.to, "created_at")} (end exclusive).
          </p>
        )}
      </div>
      {query.isPending && (
        <SiteLoader label="Loading your store statistics…" inline />
      )}
      {query.isError && (
        <Failure error={query.error} retry={() => void query.refetch()} />
      )}
      {query.data && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Object.entries(query.data.metrics)
            .filter(
              ([key]) =>
                !analytics ||
                ["page_views", "sessions", "verified_gross_receipts"].includes(
                  key,
                ),
            )
            .map(([key, value]) => (
              <div key={key} className="rounded-xl border bg-white p-5">
                <p className="text-sm text-muted-foreground">{names[key]}</p>
                <p className="mt-3 text-2xl font-semibold">
                  {key === "verified_gross_receipts"
                    ? currency.format(value)
                    : value.toLocaleString()}
                </p>
              </div>
            ))}
        </div>
      )}
      <p className="text-xs leading-5 text-muted-foreground">
        Sessions are distinct session IDs, not exact unique people. Verified
        gross receipts are not net revenue. Visitor ingestion is not connected
        to the storefront yet.
      </p>
    </div>
  );
}

interface CmsModuleProps {
  section: string;
  orderSearch?: string;
}

export function CmsModule({ section, orderSearch = "" }: CmsModuleProps) {
  const router = useRouter();
  const cache = useQueryClient();
  const [search, setSearch] = useState(orderSearch);
  const [q, setQ] = useState(orderSearch);
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [requestKind, setRequestKind] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [selected, setSelected] = useState<{
    row: CmsRow | null;
    mode: "view" | "edit";
  } | null>(null);
  const [deleting, setDeleting] = useState<CmsRow | null>(null);
  const [notice, setNotice] = useState("");
  const [productDraft, setProductDraft] = useState<ProductDraft | null>(null);
  useEffect(() => {
    if (search === q) return;
    const timer = setTimeout(() => {
      setQ(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [q, search]);
  const listing = Object.hasOwn(columns, section);
  const params = new URLSearchParams({
    ...(orderSearch && q === orderSearch
      ? { orderNumber: orderSearch }
      : { q }),
    status,
    sort,
    ...(section !== "custom-orders" && { page: String(page) }),
    category,
    paymentStatus,
    ...(section === "custom-orders" && requestKind && { kind: requestKind }),
    ...(from && { from }),
    ...(to && { to }),
  }).toString();
  const list = useQuery({
    queryKey: ["cms", section, params],
    queryFn: ({ signal }) =>
      cmsApi<CmsList>(`${section}?${params}`, { signal }),
    enabled: listing,
    placeholderData: keepPreviousData,
  });
  const profile = useQuery({
    queryKey: ["cms", "profile"],
    queryFn: () => cmsApi<CmsDetail>("profile"),
    enabled: section === "profile",
  });
  const categories = useQuery({
    queryKey: ["cms", "filter-categories"],
    queryFn: () => cmsApi<CmsList>("categories?pageSize=100&sort=name"),
    enabled: section === "products",
  });
  const detail = useQuery({
    queryKey: ["cms", section, "detail", selected?.row?.id],
    queryFn: ({ signal }) =>
      cmsApi<CmsDetail>(`${section}/${selected!.row!.id}`, { signal }),
    enabled: !!selected?.row,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const mutation = useMutation({
    mutationFn: async ({
      data,
      row,
      remove = false,
    }: {
      data?: FormData | Record<string, unknown>;
      row: CmsRow | null;
      remove?: boolean;
    }) => {
      const multipart = data instanceof FormData;
      return cmsApi(
        `${section}${row && section !== "profile" ? `/${row.id}` : ""}`,
        {
          method: remove ? "DELETE" : row ? "PATCH" : "POST",
          ...(!multipart && {
            headers: { "Content-Type": "application/json" },
          }),
          body: remove ? undefined : multipart ? data : JSON.stringify(data),
        },
      );
    },
    onSuccess: async (_result, variables) => {
      if (section === "products" && !variables.row) setProductDraft(null);
      setSelected(null);
      setDeleting(null);
      setNotice(variables.remove ? "Deleted successfully." : "Changes saved.");
      await cache.invalidateQueries({ queryKey: ["cms"] });
      if (section === "products")
        await cache.invalidateQueries({ queryKey: ["catalog"] });
      if (section === "profile") router.refresh();
    },
  });
  const activeMutation = useMutation({
    mutationFn: (record: CmsRow) => {
      const payload = new FormData();
      payload.set(
        "data",
        JSON.stringify({
          name: record.name,
          category_id: record.category_id,
          description: record.description,
          tags: record.tags,
          bestseller: record.bestseller,
          stock: record.stock,
          price: record.price,
          is_active: !record.is_active,
          updated_at: record.updated_at,
        }),
      );
      return cmsApi(`products/${record.id}`, {
        method: "PATCH",
        body: payload,
      });
    },
    onMutate: () => setNotice(""),
    onSuccess: async (_result, record) => {
      setNotice(record.is_active ? "Product disabled." : "Product activated.");
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["cms"] }),
        cache.invalidateQueries({ queryKey: ["catalog"] }),
      ]);
    },
  });
  const editable = (row: CmsRow) =>
    ["products", "categories", "users", "payment-methods"].includes(section) ||
    (["orders", "payments", "custom-orders"].includes(section) &&
      row.status === "pending");
  const row =
    detail.data && section === "payments"
      ? { ...detail.data.record, sender_profile: selected?.row?.sender_profile }
      : (detail.data?.record ?? null);
  const open = (record: CmsRow | null, mode: "view" | "edit") => {
    mutation.reset();
    setSelected({ row: record, mode });
  };
  const title = labels[section];
  const renderActions = (record: CmsRow) => (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="outline"
        className="h-11 flex-1 px-3 md:h-9 md:flex-none"
        onClick={() => open(record, "view")}
      >
        View
      </Button>
      {editable(record) && (
        <Button
          variant="ghost"
          className="h-11 flex-1 px-3 md:h-9 md:flex-none"
          aria-label={
            section === "users"
              ? undefined
              : `${section === "orders" ? "Update status for" : "Edit"} ${String(record.name ?? record.order_number ?? title)}`
          }
          title={
            section === "users"
              ? undefined
              : section === "orders"
                ? "Update status"
                : "Edit"
          }
          onClick={() => open(record, "edit")}
        >
          {section === "users" ? (
            record.is_blocked ? (
              "Unblock"
            ) : (
              "Block"
            )
          ) : (
            <>
              <Pencil aria-hidden="true" className="size-4" />
              {section === "custom-orders"
                ? "Review"
                : section === "orders"
                  ? "Update status"
                  : "Edit"}
            </>
          )}
        </Button>
      )}
      {section === "orders" && (
        <DownloadReceiptButton orderId={record.id} scope="cms" />
      )}
      {section === "products" && (
        <Button
          variant="ghost"
          className="h-11 flex-1 px-3 md:h-9 md:flex-none"
          disabled={activeMutation.isPending}
          aria-label={`${record.is_active ? "Disable" : "Activate"} ${String(record.name)}`}
          aria-pressed={Boolean(record.is_active)}
          title={record.is_active ? "Disable product" : "Activate product"}
          onClick={() => activeMutation.mutate(record)}
        >
          {record.is_active ? (
            <ToggleRight aria-hidden="true" className="size-5 text-green-700" />
          ) : (
            <ToggleLeft
              aria-hidden="true"
              className="size-5 text-muted-foreground"
            />
          )}
          {record.is_active ? "Active" : "Disabled"}
        </Button>
      )}
      {section === "categories" && (
        <Button
          variant="ghost"
          className="h-11 flex-1 px-3 text-red-700 md:h-9 md:flex-none"
          onClick={() => {
            mutation.reset();
            setDeleting(record);
          }}
        >
          <Trash2 aria-hidden="true" className="size-4" />
          Delete
        </Button>
      )}
    </div>
  );
  return (
    <>
      <p className="mb-8 text-xs text-muted-foreground">CMS / {title}</p>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            A little care for every part of your store.
          </p>
        </div>
        {listing && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={list.isFetching}
              onClick={() => void list.refetch()}
            >
              <RefreshCw className={list.isFetching ? "animate-spin" : ""} />
              Reload
            </Button>
            {["products", "categories", "payment-methods"].includes(
              section,
            ) && (
              <Button onClick={() => open(null, "edit")}>
                <Plus />
                Add{" "}
                {section === "products"
                  ? "product"
                  : section === "categories"
                    ? "category"
                    : "account"}
              </Button>
            )}
          </div>
        )}
      </div>
      {section === "products" && activeMutation.error && (
        <div role="alert" className="my-4 text-sm text-red-700">
          {activeMutation.error.message} Reload the list before retrying.
        </div>
      )}
      {notice && (
        <p
          role="status"
          className="mt-5 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800"
        >
          {notice}
        </p>
      )}
      {["dashboard", "analytics"].includes(section) && (
        <Dashboard analytics={section === "analytics"} />
      )}
      {section === "profile" && (
        <div className="mt-6 max-w-xl rounded-xl border bg-white p-6">
          {profile.isPending && (
            <SiteLoader label="Loading your profile…" inline />
          )}
          {profile.isError && (
            <Failure
              error={profile.error}
              retry={() => void profile.refetch()}
            />
          )}
          {profile.data && (
            <CmsForm
              section="profile"
              row={profile.data.record}
              busy={mutation.isPending}
              error={mutation.error?.message || ""}
              onSubmit={(data) =>
                mutation.mutate({ data, row: profile.data.record })
              }
              onCancel={() => router.push("/cms/dashboard")}
            />
          )}
        </div>
      )}
      {listing && (
        <section
          aria-label={title}
          className="mt-6 min-w-0 overflow-hidden rounded-xl border bg-white sm:mt-8"
        >
          <div className="flex flex-wrap gap-3 border-b p-3 sm:p-5 [&>select]:min-w-0 [&>select]:max-w-full">
            <div className="relative min-w-0 basis-full flex-1 sm:min-w-48 sm:basis-auto">
              <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
              <Input
                aria-label={`Search ${title}`}
                placeholder="Search…"
                className="pl-9"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            {section === "orders" && (
              <select
                aria-label="Filter by payment verification"
                className="h-10 rounded-lg border px-3 text-sm"
                value={paymentStatus}
                onChange={(event) => {
                  setPaymentStatus(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">All payment states</option>
                <option value="verified">Verified payment</option>
                <option value="unverified">No verified payment</option>
              </select>
            )}
            {section === "custom-orders" && (
              <select
                aria-label="Request type"
                className="h-10 rounded-lg border px-3 text-sm"
                value={requestKind}
                onChange={(event) => setRequestKind(event.target.value)}
              >
                <option value="">All requests</option>
                <option value="custom">Custom requests</option>
                <option value="product">Product requests</option>
              </select>
            )}
            {filters[section] && (
              <select
                aria-label="Filter by status"
                className="h-10 rounded-lg border px-3 text-sm"
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">All statuses</option>
                {filters[section].map((option) => (
                  <option key={option} value={option}>
                    {section === "orders"
                      ? orderStatusLabel(option)
                      : label(option)}
                  </option>
                ))}
              </select>
            )}
            {section === "products" && (
              <select
                aria-label="Filter by category"
                className="h-10 max-w-full rounded-lg border px-3 text-sm"
                value={category}
                onChange={(event) => {
                  setCategory(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">All categories</option>
                {categories.data?.rows.map((item) => (
                  <option key={item.id} value={item.id}>
                    {String(item.name)}
                  </option>
                ))}
              </select>
            )}
            <select
              aria-label="Sort records"
              className="h-10 rounded-lg border px-3 text-sm"
              value={sort}
              onChange={(event) => {
                setSort(event.target.value);
                setPage(1);
              }}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              {["products", "categories", "users"].includes(section) && (
                <option value="name">Name A–Z</option>
              )}
              {section === "products" && (
                <option value="price">Price low to high</option>
              )}
            </select>
            {["orders", "payments", "custom-orders"].includes(section) && (
              <div className="flex w-full flex-wrap gap-3">
                <label className="text-xs">
                  From (Dhaka)
                  <Input
                    type="date"
                    value={from}
                    onChange={(event) => {
                      setFrom(event.target.value);
                      setPage(1);
                    }}
                  />
                </label>
                <label className="text-xs">
                  Through (Dhaka)
                  <Input
                    type="date"
                    value={to}
                    onChange={(event) => {
                      setTo(event.target.value);
                      setPage(1);
                    }}
                  />
                </label>
              </div>
            )}
          </div>
          {list.isPending && (
            <SiteLoader label={`Loading ${title.toLowerCase()}…`} inline />
          )}
          {list.isError && (
            <div className="p-5">
              <Failure error={list.error} retry={() => void list.refetch()} />
            </div>
          )}
          {list.data && (
            <>
              {section === "products" && list.data.rows.length > 0 && (
                <ul
                  aria-label="Products"
                  className="grid gap-4 p-3 sm:grid-cols-2 sm:p-4 md:hidden"
                >
                  {list.data.rows.map((record) => (
                    <li
                      key={record.id}
                      className="min-w-0 rounded-2xl border bg-white p-4 shadow-sm"
                    >
                      <div className="flex items-start gap-3">
                        {typeof record.image_url === "string" &&
                        record.image_url ? (
                          <Image
                            src={record.image_url}
                            alt={String(record.name ?? "Product")}
                            width={88}
                            height={88}
                            unoptimized
                            className="size-22 shrink-0 rounded-xl bg-muted object-cover"
                          />
                        ) : (
                          <div className="flex size-22 shrink-0 items-center justify-center rounded-xl bg-muted text-xs text-muted-foreground">
                            No image
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="break-all font-mono text-[11px] text-muted-foreground">
                            {display(record.product_code)}
                          </p>
                          <h2 className="mt-1 break-words text-base font-semibold">
                            {String(record.name)}
                          </h2>
                          <span
                            className={`mt-2 inline-block rounded-full px-2 py-1 text-xs font-medium ${record.is_active ? "bg-green-50 text-green-800" : "bg-muted text-muted-foreground"}`}
                          >
                            {record.is_active ? "Active" : "Disabled"}
                          </span>
                        </div>
                      </div>
                      <dl className="my-4 grid grid-cols-2 gap-3 rounded-xl bg-[#f7f6f9] p-3 text-sm">
                        <div className="min-w-0">
                          <dt className="text-xs text-muted-foreground">
                            Price
                          </dt>
                          <dd className="mt-1 break-words font-semibold">
                            {display(record.price, "price")}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted-foreground">
                            Stock
                          </dt>
                          <dd className="mt-1 font-semibold">
                            {display(record.stock)} available
                          </dd>
                        </div>
                      </dl>
                      {record.bestseller && (
                        <p className="mb-3 text-xs font-medium text-[#6c4c85]">
                          Bestseller
                        </p>
                      )}
                      {renderActions(record)}
                    </li>
                  ))}
                </ul>
              )}
              {section === "custom-orders" && list.data.rows.length > 0 && (
                <CustomRequestCards
                  rows={list.data.rows}
                  renderActions={renderActions}
                />
              )}
              {section === "users" && list.data.rows.length > 0 && (
                <CustomerCards
                  rows={list.data.rows}
                  renderActions={renderActions}
                />
              )}
              {section === "payments" && list.data.rows.length > 0 && (
                <PaymentCards
                  rows={list.data.rows}
                  renderActions={renderActions}
                />
              )}
              {section === "orders" && list.data.rows.length > 0 && (
                <OrderCards
                  rows={list.data.rows}
                  renderActions={renderActions}
                />
              )}
              <div
                className={
                  [
                    "products",
                    "custom-orders",
                    "users",
                    "payments",
                    "orders",
                  ].includes(section)
                    ? "hidden overflow-x-auto md:block"
                    : "overflow-x-auto"
                }
              >
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#faf9fc] text-xs text-muted-foreground">
                    <tr>
                      {columns[section].map((key) => (
                        <th
                          key={key}
                          className="whitespace-nowrap px-5 py-4 font-medium"
                          scope="col"
                        >
                          {key === "product_code"
                            ? "Product ID"
                            : key === "sender_number"
                              ? "Sent by"
                              : section === "orders" && key === "customer_name"
                                ? "Customer"
                                : [
                                      "image_url",
                                      "reference_image_public_id",
                                    ].includes(key)
                                  ? "Image"
                                  : label(key)}
                        </th>
                      ))}
                      <th className="px-5 py-4" scope="col">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {list.data.rows.map((record) => (
                      <tr key={record.id} className="hover:bg-[#faf9fc]">
                        {columns[section].map((key) => (
                          <td
                            key={key}
                            className={`max-w-72 px-5 py-4 ${key === "status" ? "whitespace-nowrap" : "break-words"}`}
                          >
                            {section === "custom-orders" &&
                            key === "requested_by" ? (
                              <RequestCustomer
                                customer={record.customer}
                                ordered={record.status === "ordered"}
                              />
                            ) : section === "custom-orders" &&
                              key === "status" ? (
                              <CustomRequestStatus status={record.status} />
                            ) : section === "custom-orders" &&
                              key === "reference_image_public_id" ? (
                              <CustomRequestThumbnail
                                row={record}
                                size={64}
                                className="size-16 min-w-16"
                              />
                            ) : section === "users" && key === "image_url" ? (
                              <CustomerThumbnail imageUrl={record.image_url} />
                            ) : section === "products" &&
                              key === "image_url" ? (
                              typeof record.image_url === "string" &&
                              record.image_url ? (
                                <Image
                                  src={record.image_url}
                                  alt={String(record.name ?? "Product")}
                                  width={48}
                                  height={48}
                                  unoptimized
                                  className="size-12 min-w-12 rounded-lg object-cover"
                                />
                              ) : (
                                <span className="text-xs text-muted-foreground">
                                  No image
                                </span>
                              )
                            ) : section === "payments" &&
                              key === "order_number" ? (
                              <PaymentOrderLink
                                orderNumber={record.order_number}
                              />
                            ) : section === "payments" &&
                              key === "sender_number" ? (
                              <PaymentSender payment={record} />
                            ) : section === "payments" && key === "status" ? (
                              <PaymentStatus status={record[key]} />
                            ) : section === "orders" &&
                              key === "customer_name" ? (
                              <OrderCustomer order={record} />
                            ) : section === "orders" && key === "status" ? (
                              <OrderStatus status={record[key]} />
                            ) : key === "product_code" ? (
                              <span className="block max-w-40 break-all font-mono text-xs text-muted-foreground">
                                {display(
                                  section === "custom-orders"
                                    ? requestProductCode(record)
                                    : record.product_code,
                                  key,
                                )}
                                {record.is_product_request === true && (
                                  <span className="block font-sans">
                                    Product request
                                  </span>
                                )}
                              </span>
                            ) : (
                              display(record[key], key)
                            )}
                          </td>
                        ))}
                        <td className="px-5 py-4">{renderActions(record)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!list.data.rows.length && (
                <div role="status" className="p-12 text-center">
                  <p className="font-medium">
                    {q || status || category
                      ? "No matching records"
                      : "No records yet"}
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {q || status || category
                      ? "Try another search or filter."
                      : "New records will appear here."}
                  </p>
                </div>
              )}
              {section !== "custom-orders" && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4 text-xs text-muted-foreground">
                  <span>
                    {list.data.total.toLocaleString()} records · page{" "}
                    {list.data.page} of{" "}
                    {Math.max(1, Math.ceil(list.data.total / 20))}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      className="h-9 px-3"
                      variant="outline"
                      disabled={page === 1 || list.isFetching}
                      onClick={() => setPage(page - 1)}
                    >
                      Previous
                    </Button>
                    <Button
                      className="h-9 px-3"
                      variant="outline"
                      disabled={page * 20 >= list.data.total || list.isFetching}
                      onClick={() => setPage(page + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}
      <Dialog
        open={!!selected}
        onOpenChange={(value) => {
          if (!value && !mutation.isPending) setSelected(null);
        }}
      >
        <DialogContent
          className={
            ["custom-orders", "users", "orders"].includes(section)
              ? "p-4 sm:p-6"
              : undefined
          }
          onEscapeKeyDown={(event) => {
            if (mutation.isPending) event.preventDefault();
          }}
          onInteractOutside={(event) => {
            if (mutation.isPending) event.preventDefault();
          }}
        >
          <DialogTitle className="text-xl font-semibold">
            {section === "orders" && selected?.mode === "edit" ? (
              "Update order status"
            ) : (
              <>
                {selected?.mode === "edit"
                  ? selected.row
                    ? "Edit"
                    : "Add"
                  : "View"}{" "}
                {section === "users" ? "customer" : title.toLowerCase()}
              </>
            )}
          </DialogTitle>
          <DialogDescription className="mt-2 text-sm text-muted-foreground">
            {selected?.mode === "view"
              ? "Review the latest saved details."
              : section === "products" && !selected?.row
                ? "Your draft is kept when you close this dialog while staying on this page."
                : "Review your changes before saving."}
          </DialogDescription>
          {selected?.row &&
            (detail.isPending ||
              (selected.mode === "edit" && detail.isFetching)) && (
              <p role="status" className="mt-4 text-sm text-muted-foreground">
                Loading details…
              </p>
            )}
          {selected?.row && detail.isError && (
            <div className="mt-4">
              <Failure
                error={detail.error}
                retry={() => void detail.refetch()}
              />
            </div>
          )}
          {selected?.mode === "view" && row && (
            <Details
              row={row}
              related={detail.data?.related}
              section={section}
            />
          )}
          {selected?.mode === "edit" &&
            (!selected.row ||
              (row && !detail.isFetching && !detail.isError)) && (
              <>
                {row &&
                  ["orders", "payments", "custom-orders"].includes(section) && (
                    <Details
                      row={row}
                      related={detail.data?.related}
                      section={section}
                    />
                  )}
                {row && !editable(row) ? (
                  <p role="status" className="mt-4 text-sm">
                    This record is already finalized. Reload the list to see its
                    current status.
                  </p>
                ) : (
                  <CmsForm
                    key={row?.id || "new"}
                    section={section}
                    row={row}
                    draft={section === "products" && !row ? productDraft : null}
                    onDraftChange={
                      section === "products" && !row
                        ? setProductDraft
                        : undefined
                    }
                    busy={mutation.isPending}
                    error={mutation.error?.message || ""}
                    onCancel={() => setSelected(null)}
                    onSubmit={(data) => mutation.mutate({ data, row })}
                  />
                )}
              </>
            )}
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={!!deleting}
        onOpenChange={(value) => {
          if (!value && !mutation.isPending) setDeleting(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogTitle className="text-xl font-semibold">
            Delete category?
          </AlertDialogTitle>
          <AlertDialogDescription className="mt-3 text-sm text-muted-foreground">
            {String(deleting?.name || "This record")} will be deleted
            permanently.
            {" Categories assigned to products cannot be deleted."}
          </AlertDialogDescription>
          {mutation.error && (
            <p role="alert" className="mt-4 text-sm text-red-700">
              {mutation.error.message}
            </p>
          )}
          <div className="mt-6 flex justify-end gap-2">
            <AlertDialogCancel asChild>
              <Button variant="outline" disabled={mutation.isPending}>
                Cancel
              </Button>
            </AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={mutation.isPending}
              onClick={() => mutation.mutate({ row: deleting, remove: true })}
            >
              {mutation.isPending ? "Deleting…" : "Delete category"}
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
