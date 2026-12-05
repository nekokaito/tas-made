"use client";

import { useEffect, useRef } from "react";
import type { FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { CreditCard, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CheckoutRequestError, requestCheckout } from "@/lib/checkout-client";
import {
  checkoutPayment,
  formatCheckoutPrice,
  type CheckoutOrder,
} from "@/lib/checkout-payment";
import styles from "./checkout.module.css";

interface CheckoutPaymentProps {
  order: CheckoutOrder;
  onPayment: (order: CheckoutOrder) => void | Promise<void>;
}

const accountLabels = {
  merchant: "Merchant",
  business: "Business",
  personal: "Personal",
};

export default function CheckoutPayment({
  order,
  onPayment,
}: CheckoutPaymentProps) {
  const { account, payment } = order;
  const heading = useRef<HTMLHeadingElement>(null);
  const submission = useRef<{
    id: string;
    sender: string;
    transaction: string;
  } | null>(null);
  const send = useMutation({
    gcTime: 0,
    mutationFn: (data: NonNullable<typeof submission.current>) =>
      requestCheckout(`/${order.id}`, data),
    onSuccess: async (updated) => {
      submission.current = null;
      await onPayment(updated);
      send.reset();
    },
  });
  const isDraft = order.status === "draft";
  const closed = order.status === "not_completed";
  const canSubmit =
    isDraft ||
    (order.status === "pending" && (!payment || payment.status === "rejected"));

  useEffect(() => {
    heading.current?.focus();
  }, [canSubmit]);

  function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (send.isPending) return;
    const fields = new FormData(event.currentTarget);
    const sender = String(fields.get("sender")).trim();
    const transaction = String(fields.get("transaction")).trim().toUpperCase();
    const prior = submission.current;
    const id =
      prior?.sender === sender && prior.transaction === transaction
        ? prior.id
        : crypto.randomUUID();
    const parsed = checkoutPayment.safeParse({ id, sender, transaction });
    if (!parsed.success) {
      const field = event.currentTarget.elements.namedItem(
        parsed.error.issues[0].path[0] as string,
      );
      if (field instanceof HTMLInputElement) {
        field.setCustomValidity(parsed.error.issues[0].message);
        field.reportValidity();
      }
      return;
    }
    submission.current = parsed.data;
    send.mutate(parsed.data);
  }

  return (
    <div className={styles.layout}>
      <section className={styles.panel} aria-labelledby="how-to-pay">
        <div className={styles.review}>
          <h2 id="how-to-pay" ref={heading} tabIndex={-1}>
            <CreditCard aria-hidden="true" /> How to pay
          </h2>
          {order.reference && (
            <p className={styles.reference}>
              Order reference <strong>{order.reference}</strong>
            </p>
          )}
          {closed && (
            <p role="status">
              This order is closed. If you already paid, contact Tas Made with
              your order reference.
            </p>
          )}
          {payment?.status === "verified" && (
            <p role="status">Your bKash payment has been verified.</p>
          )}
          {payment?.status === "pending" && (
            <p role="status">
              Order placed. Tas Made will verify your bKash transfer.
            </p>
          )}
          {canSubmit && (
            <>
              {payment?.status === "rejected" && (
                <p className={styles.error} role="alert">
                  Payment rejected. {payment.reason} Check the details of your
                  transfer before submitting again.
                </p>
              )}
              <div className={styles.receiving}>
                <h3>
                  <Image
                    src="/checkout/bkash-bird.png"
                    alt=""
                    width={40}
                    height={40}
                    className={styles.bkashLogo}
                  />
                  bKash receiving account
                </h3>
                <dl>
                  <div>
                    <dt>Account number</dt>
                    <dd>
                      <strong>{account.number}</strong>
                    </dd>
                  </div>
                  <div>
                    <dt>Account type</dt>
                    <dd>{accountLabels[account.type]}</dd>
                  </div>
                </dl>
              </div>
              {!account.active ? (
                <p role="status">
                  This receiving account is now inactive. If you already
                  transferred the money, enter the details below. Contact Tas
                  Made before making a new transfer.
                </p>
              ) : !payment ? (
                <p>
                  Use{" "}
                  <strong>
                    {account.type === "personal" ? "Send Money" : "Payment"}
                  </strong>{" "}
                  in bKash to transfer{" "}
                  <strong>{formatCheckoutPrice(order.total)}</strong> to the
                  receiving number above. Then enter the number you paid from
                  and the transaction ID from bKash.
                </p>
              ) : null}
              <form className={styles.paymentForm} onSubmit={submitPayment}>
                <div className={styles.fields}>
                  <label>
                    Your bKash number
                    <Input
                      name="sender"
                      type="tel"
                      inputMode="numeric"
                      maxLength={11}
                      pattern="01[3-9][0-9]{8}"
                      placeholder="01XXXXXXXXX"
                      autoComplete="off"
                      required
                      onInput={(event) =>
                        event.currentTarget.setCustomValidity("")
                      }
                    />
                  </label>
                  <label>
                    Transaction ID
                    <Input
                      name="transaction"
                      maxLength={100}
                      autoCapitalize="characters"
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="bKash transaction ID"
                      required
                      onInput={(event) =>
                        event.currentTarget.setCustomValidity("")
                      }
                    />
                  </label>
                </div>
                {send.error && (
                  <p role="alert" className={styles.error}>
                    {send.error.message}
                  </p>
                )}
                <Button
                  type="submit"
                  className={styles.action}
                  disabled={send.isPending}
                >
                  {send.isPending
                    ? "Submitting payment…"
                    : isDraft
                      ? "Submit payment and place order"
                      : "Submit payment details"}
                </Button>
                {send.error instanceof CheckoutRequestError &&
                  send.error.status === 401 && (
                    <Link
                      className={styles.login}
                      href={`/login?next=checkout&${isDraft ? "attempt" : "order"}=${order.id}`}
                    >
                      Log in again
                    </Link>
                  )}
              </form>
            </>
          )}
          {!canSubmit && (
            <Button asChild variant="outline">
              <Link href="/orders">View my orders</Link>
            </Button>
          )}
        </div>
      </section>
      <aside className={styles.summary} aria-labelledby="payment-summary">
        <h2 id="payment-summary">
          <ShoppingBag aria-hidden="true" />
          {isDraft ? "Checkout summary" : "Order summary"}
        </h2>
        <ul className={styles.items}>
          {order.items.map((item) => (
            <li key={item.productId ?? item.customOrderId}>
              <div>
                <strong>{item.name}</strong>
                <small>Qty {item.quantity}</small>
              </div>
              <span>{formatCheckoutPrice(item.price * item.quantity)}</span>
            </li>
          ))}
        </ul>
        <dl className={styles.bill}>
          <div>
            <dt>Subtotal</dt>
            <dd>{formatCheckoutPrice(order.subtotal)}</dd>
          </div>
          <div>
            <dt>Delivery</dt>
            <dd>{formatCheckoutPrice(order.delivery)}</dd>
          </div>
          <div className={styles.total}>
            <dt>Total</dt>
            <dd>{formatCheckoutPrice(order.total)}</dd>
          </div>
        </dl>
      </aside>
    </div>
  );
}
