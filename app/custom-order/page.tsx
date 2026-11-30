"use client";

import { productHref } from "@/lib/product-url";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCustomerSession } from "@/lib/auth/use-customer-session";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ImagePlus, PackageOpen } from "lucide-react";
import { useCatalog } from "@/lib/use-catalog";
import CatalogState from "@/components/products/catalog-state";
import { useCartStore } from "@/lib/cart-store";
import type { Product } from "@/types/product";
import {
  customRequestApi,
  type CustomOrderList,
  type CustomOrder,
} from "@/lib/custom-orders";
import styles from "./custom-order.module.css";
import BagTrigger from "@/components/share/bag-trigger";
import { RequestContact } from "./request-contact";
import { ReferencePhoto } from "@/components/share/reference-photo";
import SiteLoader from "@/components/share/site-loader";

const MAX_PHOTO_SIZE = 4 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

function statusLabel(status: CustomOrder["status"]) {
  const labels = {
    pending: "Pending review",
    quoted: "Quote ready",
    accepted: "Proposal accepted",
    rejected: "Rejected",
    declined: "Proposal declined",
    ordered: "Ordered",
  };
  return labels[status];
}

function productFromCustomOrder(
  order: CustomOrder,
  products: Product[],
): Product {
  const reference = products.find(
    (product) => product.id === order.reference_product_id,
  );
  return {
    id: `custom:${order.id}`,
    customOrderId: order.id,
    productCode: order.product_code,
    name: order.title,
    price: order.quoted_price ?? 0,
    image: reference?.image ?? "/tas-logo.png",
    description: order.description,
  };
}

export default function CustomOrderPage() {
  const { data } = useCustomerSession();
  return <CustomOrderContent key={data?.customer.id ?? "guest"} />;
}

function CustomOrderContent() {
  const catalog = useCatalog();
  const { data } = catalog;
  const products = data?.products ?? [];
  const session = useCustomerSession();
  const customerId = session.data?.customer.id;
  const cache = useQueryClient();
  const requests = useQuery({
    queryKey: ["customer", "custom-orders", customerId],
    enabled: !!customerId,
    queryFn: async ({ signal }) => {
      const data = await customRequestApi<CustomOrderList>({ signal });
      if (data.customerId !== customerId)
        throw new Error("Your account changed. Please reload.");
      return data;
    },
    retry: false,
    refetchInterval: 30_000,
  });
  const orders = requests.data?.orders ?? [];
  const loading = session.isPending || (!!customerId && requests.isPending);
  const [view, setView] = useState<"list" | "form">("list");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [referenceProductId, setReferenceProductId] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [submissionId, setSubmissionId] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: async (options: RequestInit) => {
      const result = await customRequestApi<{
        customerId: string;
        order: CustomOrder;
      }>(options);
      const activeSession = cache.getQueryData<{
        customer: { id: string };
      } | null>(["customer", "session"]);
      if (
        result.customerId !== customerId ||
        activeSession?.customer.id !== customerId
      )
        throw new Error("Your account changed. Please reload.");
      return result.order;
    },
    onSuccess: (order) => {
      cache.setQueryData<CustomOrderList>(
        ["customer", "custom-orders", customerId],
        (previous) =>
          previous
            ? {
                ...previous,
                orders: previous.orders.some((item) => item.id === order.id)
                  ? previous.orders.map((item) =>
                      item.id === order.id ? order : item,
                    )
                  : [order, ...previous.orders],
              }
            : previous,
      );
    },
    onSettled: () =>
      cache.invalidateQueries({
        queryKey: ["customer", "custom-orders", customerId],
      }),
  });
  const saving = mutation.isPending;
  const addCustomOrderItem = useCartStore((state) => state.addCustomOrderItem);
  const bagItems = useCartStore((state) => state.items);
  const selected = orders.find((order) => order.id === selectedId);
  const referenceProduct = selected
    ? products.find((product) => product.id === selected.reference_product_id)
    : null;

  async function submitOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (!photo) {
      setError("Add a reference picture before sending your request.");
      return;
    }
    setError("");
    const id = submissionId ?? crypto.randomUUID();
    setSubmissionId(id);
    const form = new FormData();
    form.set(
      "data",
      JSON.stringify({
        id,
        title,
        description,
        referenceProductId: referenceProductId || null,
      }),
    );
    form.set("image", photo);
    try {
      const order = await mutation.mutateAsync({ method: "POST", body: form });
      cache.setQueryData<CustomOrderList>(
        ["customer", "custom-orders", customerId],
        (previous) => ({
          customerId: customerId!,
          orders: [
            order,
            ...(previous?.orders ?? []).filter((item) => item.id !== order.id),
          ],
        }),
      );
      setSelectedId(order.id);
      setView("list");
      setTitle("");
      setDescription("");
      setReferenceProductId("");
      setPhoto(null);
      setSubmissionId(null);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Your request could not be submitted. Please retry.",
      );
    }
  }

  async function reviewProposal(status: "accepted" | "declined") {
    if (!selected || selected.status !== "quoted" || saving) return;
    setError("");
    try {
      const order = await mutation.mutateAsync({
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: selected.id, status }),
      });
      if (order.status === "accepted") {
        await useCartStore.persist.rehydrate();
        addCustomOrderItem(productFromCustomOrder(order, products));
      }
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Your decision could not be saved. Please retry.",
      );
    }
  }

  function choosePhoto(file: File | undefined) {
    if (!file) {
      setPhoto(null);
      return;
    }
    if (
      !ALLOWED_PHOTO_TYPES.includes(file.type) ||
      file.size > MAX_PHOTO_SIZE
    ) {
      setError("Choose a JPG, PNG, or WebP image smaller than 4 MiB.");
      setPhoto(null);
      return;
    }
    setError("");
    setPhoto(file);
  }

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <Link href="/" className="back-button">
          <ArrowLeft size={16} aria-hidden="true" /> Back to home
        </Link>
        <header className={styles.header}>
          <h1 className="loubag-font">Your custom order</h1>
          <p>
            Tell us what you imagine. A color, a character, a little gift, or
            something entirely your own.
          </p>
        </header>

        {(error || session.error || requests.error) && (
          <div role="alert" className={styles.error}>
            {error || session.error?.message || requests.error?.message}
            <button
              type="button"
              className={styles.textButton}
              onClick={() =>
                void (customerId ? requests.refetch() : session.refetch())
              }
            >
              Retry
            </button>
          </div>
        )}
        {!loading && !customerId ? (
          <section className={styles.empty}>
            <h2 className="loubag-font">Sign in to send a custom request</h2>
            <p>
              Your requests and our proposals will be saved to your account.
            </p>
            <Link href="/login" className={styles.primaryButton}>
              Sign in <ArrowRight size={18} />
            </Link>
          </section>
        ) : view === "form" ? (
          <section className={styles.panel} aria-labelledby="form-title">
            <button
              type="button"
              className="back-button"
              onClick={() => {
                setView("list");
                setError("");
              }}
            >
              <ArrowLeft size={16} aria-hidden="true" /> My requests
            </button>
            <h2 id="form-title" className="loubag-font">
              Let&apos;s make something lovely.
            </h2>
            <p className={styles.helper}>
              Share as much detail as you can. You can attach a picture or point
              us to a product you already love.
            </p>
            <form onSubmit={submitOrder} className={styles.form}>
              <fieldset disabled={saving} className="contents">
                <legend className="sr-only">Custom request details</legend>
                <div className={styles.field}>
                  <label htmlFor="order-title">
                    What would you like us to make? <span>*</span>
                  </label>
                  <input
                    id="order-title"
                    value={title}
                    onChange={(event) => {
                      setTitle(event.target.value);
                      setSubmissionId(null);
                    }}
                    placeholder="e.g. A tiny sunflower bouquet"
                    required
                    maxLength={100}
                  />
                </div>
                <div className={styles.field}>
                  <label htmlFor="order-description">
                    Tell us about your idea <span>*</span>
                  </label>
                  <textarea
                    id="order-description"
                    value={description}
                    onChange={(event) => {
                      setDescription(event.target.value);
                      setSubmissionId(null);
                    }}
                    placeholder="Size, colors, details, occasion, or anything else we should know…"
                    required
                    minLength={10}
                    maxLength={2000}
                    rows={6}
                  />
                </div>
                <div className={styles.field}>
                  <label htmlFor="reference-product">
                    Inspired by one of our products? <em>Optional</em>
                  </label>
                  <select
                    id="reference-product"
                    disabled={catalog.isPending || catalog.isError}
                    value={referenceProductId}
                    onChange={(event) => {
                      setReferenceProductId(event.target.value);
                      setSubmissionId(null);
                    }}
                  >
                    <option value="">No product reference</option>
                    {products.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name}
                      </option>
                    ))}
                  </select>
                  <CatalogState query={catalog} />
                </div>
                <div className={styles.field}>
                  <label htmlFor="reference-photo">
                    Add a reference picture <span>*</span>
                  </label>
                  <label className={styles.upload} htmlFor="reference-photo">
                    <ImagePlus size={22} />
                    <span>
                      {photo ? photo.name : "Choose a JPG, PNG, or WebP image"}
                    </span>
                    <small>Up to 4 MiB</small>
                  </label>
                  <input
                    id="reference-photo"
                    type="file"
                    required
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => {
                      choosePhoto(event.target.files?.[0]);
                      setSubmissionId(null);
                    }}
                    className={styles.fileInput}
                  />
                </div>
                <p className={styles.notice}>
                  Your request will be sent to our team for review. We will send
                  a price proposal or a review note to your account.
                </p>
                <button
                  className={styles.primaryButton}
                  type="submit"
                  disabled={saving}
                >
                  {" "}
                  {saving ? "Saving…" : "Send my request"}{" "}
                  <ArrowRight size={18} />
                </button>
              </fieldset>
            </form>
          </section>
        ) : selected ? (
          <section className={styles.panel} aria-labelledby="detail-title">
            <button
              type="button"
              className="back-button"
              onClick={() => {
                setSelectedId(null);
                setError("");
              }}
            >
              <ArrowLeft size={16} aria-hidden="true" /> All requests
            </button>
            <div className={styles.detailHeading}>
              <div>
                <p className={styles.date}>
                  Product ID: {selected.product_code}
                </p>
                <h2 id="detail-title" className="loubag-font">
                  {selected.title}
                </h2>
              </div>
              <span className={`${styles.status} ${styles[selected.status]}`}>
                {statusLabel(selected.status)}
              </span>
            </div>
            <p className={styles.date}>
              Sent{" "}
              {new Date(selected.created_at).toLocaleDateString(undefined, {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </p>
            {selected.hasImage && (
              <ReferencePhoto
                src={`/api/custom-orders/${selected.id}/reference`}
                fullSizeSrc={`/api/custom-orders/${selected.id}/reference?size=original`}
                alt="Your reference for this custom order"
                className={styles.detailPhoto}
              />
            )}
            <div className={styles.detailGrid}>
              <div>
                <h3>Your idea</h3>
                <p className={styles.multiline}>{selected.description}</p>
              </div>
              <div>
                <h3>Reference product</h3>
                {referenceProduct ? (
                  <Link
                    href={productHref(referenceProduct)}
                    className={styles.productLink}
                  >
                    <Image
                      src={referenceProduct.image}
                      alt=""
                      width={56}
                      height={56}
                    />
                    {referenceProduct.name}
                    <ArrowRight size={16} />
                  </Link>
                ) : (
                  <p>None selected</p>
                )}
              </div>
            </div>
            <div className={styles.response}>
              {selected.status === "pending" && (
                <>
                  <h3>We have your idea ♡</h3>
                  <p>
                    Your idea is pending review. Our team will review the
                    details and send you a proposal or a note.
                  </p>
                </>
              )}
              {selected.status === "quoted" && (
                <>
                  <h3>Your proposal is ready</h3>
                  {selected.admin_note && <p>{selected.admin_note}</p>}
                  <p className={styles.price}>
                    Quoted cost: ৳{selected.quoted_price?.toLocaleString()}
                  </p>
                  <p>
                    Accept this proposal to add your custom piece to your bag.
                    Once accepted, the request cannot be cancelled.
                  </p>
                  <button
                    type="button"
                    className={styles.primaryButton}
                    disabled={saving}
                    onClick={() => void reviewProposal("accepted")}
                  >
                    {saving ? "Accepting…" : "Accept proposal and add to bag"}{" "}
                    <ArrowRight size={18} />
                  </button>
                  <button
                    type="button"
                    className={styles.cancelButton}
                    disabled={saving}
                    onClick={() => void reviewProposal("declined")}
                  >
                    Decline proposal
                  </button>
                </>
              )}
              {selected.status === "rejected" && (
                <>
                  <h3>We can&apos;t make this one</h3>
                  <p>
                    {selected.admin_note ||
                      "This request was declined. You can always send us another idea."}
                  </p>
                </>
              )}
              {selected.status === "accepted" && (
                <>
                  <h3>Proposal accepted!</h3>
                  {selected.admin_note && <p>{selected.admin_note}</p>}
                  <p className={styles.price}>
                    Agreed cost:{" "}
                    {selected.quoted_price === null
                      ? "Awaiting quote"
                      : `৳${selected.quoted_price.toLocaleString()}`}
                  </p>
                  {bagItems.some(
                    (item) => item.product.customOrderId === selected.id,
                  ) ? (
                    <BagTrigger className={styles.bagLink}>
                      View in your bag <ArrowRight size={16} />
                    </BagTrigger>
                  ) : (
                    <button
                      type="button"
                      className={styles.bagLink}
                      onClick={() =>
                        addCustomOrderItem(
                          productFromCustomOrder(selected, products),
                        )
                      }
                    >
                      Add back to bag <ArrowRight size={16} />
                    </button>
                  )}
                  <p className={styles.lockedNote}>
                    This request cannot be cancelled here.
                  </p>
                </>
              )}
              {selected.status === "declined" && (
                <>
                  <h3>Proposal declined</h3>
                  <p>
                    You declined this proposal. You can send us another idea.
                  </p>
                </>
              )}
              {selected.status === "ordered" && (
                <>
                  <h3>Custom piece ordered</h3>
                  <p>This request has already been ordered.</p>
                </>
              )}
              <RequestContact status={selected.status} />
            </div>
          </section>
        ) : loading ? (
          <SiteLoader label="Gathering your custom requests…" />
        ) : requests.isError ? (
          <div className={styles.empty}>
            Your requests could not be loaded. Please retry.
          </div>
        ) : orders.length === 0 ? (
          <section className={styles.empty} aria-labelledby="empty-title">
            <div className={styles.emptyIcon}>
              <PackageOpen size={35} strokeWidth={1.4} />
            </div>
            <p className={styles.eyebrow}>Something made just for you</p>
            <h2 id="empty-title" className="loubag-font">
              Try your first custom order.
            </h2>
            <p>
              Have an idea in mind? Save a few details and a reference picture
              to start your request.
            </p>
            <button
              className={styles.primaryButton}
              onClick={() => setView("form")}
            >
              Start a custom order <ArrowRight size={18} />
            </button>
          </section>
        ) : (
          <section aria-labelledby="list-title">
            <div className={styles.listHeader}>
              <div>
                <h2 id="list-title" className="loubag-font">
                  Custom requests
                </h2>
              </div>
              <button
                className={styles.primaryButton}
                onClick={() => setView("form")}
              >
                New request <ArrowRight size={18} />
              </button>
            </div>
            <div className={styles.cards}>
              {orders.map((order) => (
                <button
                  key={order.id}
                  type="button"
                  className={styles.card}
                  onClick={() => {
                    setSelectedId(order.id);
                  }}
                >
                  <div className={styles.cardImage}>
                    {order.hasImage ? (
                      <Image
                        src={`/api/custom-orders/${order.id}/reference?size=thumbnail`}
                        alt=""
                        width={100}
                        height={100}
                        unoptimized
                        className={styles.photo}
                      />
                    ) : (
                      <ImagePlus size={30} strokeWidth={1.2} />
                    )}
                  </div>
                  <div className={styles.cardBody}>
                    <span
                      className={`${styles.status} ${styles[order.status]}`}
                    >
                      {statusLabel(order.status)}
                    </span>
                    <small>Product ID: {order.product_code}</small>
                    <h3>{order.title}</h3>
                    <p>{order.description}</p>
                    <small>
                      {new Date(order.created_at).toLocaleDateString()}
                    </small>
                  </div>
                  <ArrowRight className={styles.cardArrow} size={20} />
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
