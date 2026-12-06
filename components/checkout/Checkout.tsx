"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, MapPin, ShoppingBag, Truck } from "lucide-react";
import type { z } from "zod";
import SiteLoader from "@/components/shared/site-loader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { selectCartSubtotal, useCartStore } from "@/lib/cart-store";
import {
  bangladeshDistricts,
  checkoutBill,
  deliveryDetails,
  formatDeliveryAddress,
} from "@/lib/checkout";
import {
  formatCheckoutPrice as formatPrice,
  type checkoutStart,
} from "@/lib/checkout-payment";
import {
  deliveryZoneNames,
  deliveryZones,
  type DeliveryRates,
  type DeliveryZone,
} from "@/lib/delivery-rates";
import styles from "./checkout.module.css";

interface CheckoutProps {
  contact: { name: string; phone: string; email: string };
  deliveryRates: DeliveryRates;
  startingPayment: boolean;
  paymentError?: string;
  paymentLogin?: string;
  beginPayment: (
    delivery: z.output<typeof deliveryDetails>,
    items: z.input<typeof checkoutStart>["items"],
    total: number,
  ) => void;
}

const subscribeToBagHydration = (listener: () => void) =>
  useCartStore.persist?.onFinishHydration(listener) ?? (() => {});
const isBagHydrated = () => useCartStore.persist?.hasHydrated() ?? true;
const isServerBagHydrated = () => false;

export default function Checkout({
  contact,
  deliveryRates,
  startingPayment,
  paymentError,
  paymentLogin,
  beginPayment,
}: CheckoutProps) {
  const hydrated = useSyncExternalStore(
    subscribeToBagHydration,
    isBagHydrated,
    isServerBagHydrated,
  );
  const items = useCartStore((state) => state.items);
  const subtotal = useCartStore(selectCartSubtotal);
  const [zone, setZone] = useState<DeliveryZone | null>(null);
  const [district, setDistrict] = useState("");
  const [review, setReview] = useState<z.output<typeof deliveryDetails> | null>(
    null,
  );
  const [error, setError] = useState("");
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const bill = checkoutBill(subtotal, review?.zone ?? zone, deliveryRates);

  useEffect(() => {
    if (review) reviewHeading.current?.focus();
  }, [review]);

  function reviewDelivery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = deliveryDetails.safeParse(
      Object.fromEntries(new FormData(event.currentTarget)),
    );
    if (!result.success) {
      setError(result.error.issues[0].message);
      return;
    }
    setError("");
    setReview(result.data);
  }

  if (!hydrated) return <SiteLoader label="Loading your bag…" />;

  if (!items.length)
    return (
      <section className={styles.empty}>
        <ShoppingBag aria-hidden="true" />
        <h2>Your bag is empty</h2>
        <Button asChild className={styles.action}>
          <Link href="/products">
            Explore the shop <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </section>
    );

  return (
    <div className={styles.layout}>
      <section className={styles.panel} aria-label="Delivery details">
        <form
          onSubmit={reviewDelivery}
          onChange={() => setError("")}
          hidden={!!review}
        >
          <h2>
            <MapPin aria-hidden="true" /> Delivery details
          </h2>
          <div className={styles.fields}>
            <label className={styles.wide}>
              Full name
              <Input
                ref={nameInput}
                name="name"
                autoComplete="shipping name"
                defaultValue={contact.name}
                placeholder="Recipient’s full name"
                maxLength={160}
                required
              />
            </label>
            <label>
              Phone number
              <Input
                name="phone"
                type="tel"
                autoComplete="shipping tel"
                defaultValue={contact.phone}
                placeholder="01XXXXXXXXX"
                maxLength={30}
                required
              />
            </label>
            <label>
              Email address
              <Input
                name="email"
                type="email"
                autoComplete="shipping email"
                defaultValue={contact.email}
                placeholder="name@example.com"
                maxLength={254}
                required
              />
            </label>
            <label className={styles.wide}>
              Street address
              <textarea
                name="streetAddress"
                autoComplete="shipping street-address"
                placeholder="House or flat, road, and area"
                rows={3}
                maxLength={500}
                required
              />
            </label>
            <label>
              City
              <Input
                name="city"
                autoComplete="shipping address-level2"
                maxLength={100}
                required
              />
            </label>
            <label>
              ZIP code
              <Input
                name="zipCode"
                autoComplete="shipping postal-code"
                inputMode="numeric"
                maxLength={4}
                required
              />
            </label>
          </div>
          <fieldset className={styles.zones}>
            <legend>Delivery zone</legend>
            <div className={styles.zoneOptions}>
              {deliveryZoneNames.map((value) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="zone"
                    value={value}
                    checked={zone === value}
                    onChange={() => {
                      setZone(value);
                      if (value === "inside") setDistrict("");
                    }}
                    required
                  />
                  <span>
                    {deliveryZones[value]}
                    <small>{formatPrice(deliveryRates[value])}</small>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {zone === "outside" && (
            <label className={styles.district}>
              District
              <select
                name="district"
                autoComplete="shipping address-level1"
                value={district}
                onChange={(event) => setDistrict(event.target.value)}
                required
              >
                <option value="">Choose a district</option>
                {bangladeshDistricts.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
          )}
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <Button type="submit" className={styles.action}>
            Review delivery <ArrowRight aria-hidden="true" />
          </Button>
        </form>
        {review && (
          <div className={styles.review}>
            <h2 ref={reviewHeading} tabIndex={-1}>
              <MapPin aria-hidden="true" /> Review delivery
            </h2>
            <div>
              <p>
                <strong>{review.name}</strong>
              </p>
              <p>{review.phone}</p>
              <p>{review.email}</p>
            </div>
            <div>
              <p className={styles.address}>{formatDeliveryAddress(review)}</p>
              <p>
                {[review.district, deliveryZones[review.zone]]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={startingPayment}
              onClick={() => {
                setReview(null);
                requestAnimationFrame(() => nameInput.current?.focus());
              }}
            >
              Edit delivery details
            </Button>
          </div>
        )}
      </section>
      <aside className={styles.summary} aria-labelledby="checkout-summary">
        <h2 id="checkout-summary">
          <ShoppingBag aria-hidden="true" /> Order summary
        </h2>
        <ul className={styles.items}>
          {items.map(({ product, quantity }) => (
            <li key={product.id}>
              <div>
                <strong>{product.name}</strong>
                <small>
                  {product.customOrderId ? "Custom order · " : ""}Qty {quantity}
                </small>
              </div>
              <span>{formatPrice(product.price * quantity)}</span>
            </li>
          ))}
        </ul>
        <dl className={styles.bill} aria-live="polite" aria-atomic="true">
          <div>
            <dt>Subtotal</dt>
            <dd>{formatPrice(bill.subtotal)}</dd>
          </div>
          <div>
            <dt>
              <Truck aria-hidden="true" /> Delivery
            </dt>
            <dd>
              {bill.delivery === null
                ? "Select a zone"
                : formatPrice(bill.delivery)}
            </dd>
          </div>
          <div className={styles.total}>
            <dt>
              {bill.delivery === null ? "Total before delivery" : "Total"}
            </dt>
            <dd>{formatPrice(bill.total)}</dd>
          </div>
        </dl>
        {review && (
          <>
            {paymentError && (
              <p className={styles.error} role="alert">
                {paymentError}
              </p>
            )}
            {paymentLogin && (
              <Link href={paymentLogin} className={styles.login}>
                Log in again
              </Link>
            )}
            <Button
              type="button"
              className={styles.action}
              disabled={startingPayment}
              onClick={() =>
                beginPayment(
                  review,
                  items.map(({ product, quantity }) => ({
                    product_id: product.customOrderId ? undefined : product.id,
                    custom_order_id: product.customOrderId,
                    quantity,
                  })),
                  bill.total,
                )
              }
            >
              {startingPayment ? "Loading bKash instructions…" : "How to pay"}{" "}
              <ArrowRight aria-hidden="true" />
            </Button>
          </>
        )}
      </aside>
    </div>
  );
}
