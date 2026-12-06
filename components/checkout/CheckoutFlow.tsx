"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { z } from "zod";
import Checkout from "@/components/checkout/Checkout";
import CheckoutPayment from "@/components/checkout/CheckoutPayment";
import SiteLoader from "@/components/shared/site-loader";
import { Button } from "@/components/ui/button";
import { useCartStore } from "@/lib/cart-store";
import { CheckoutRequestError, requestCheckout } from "@/lib/checkout-client";
import { checkoutId, type checkoutStart } from "@/lib/checkout-payment";
import type { DeliveryRates } from "@/lib/delivery-rates";
import styles from "./checkout.module.css";

interface CheckoutFlowProps {
  customerId: string;
  contact: { name: string; phone: string; email: string };
  deliveryRates: DeliveryRates | null;
}

export default function CheckoutFlow({
  customerId,
  contact,
  deliveryRates,
}: CheckoutFlowProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const params = useSearchParams();
  const attempt = params.get("attempt");
  const rawId = params.get("order") ?? attempt;
  const parsed = checkoutId.safeParse(rawId);
  const id = parsed.success ? parsed.data : null;
  const key = ["customer", "checkout", customerId, id] as const;
  const appliedAttempt = useRef<string | null>(null);

  const create = useMutation({
    gcTime: 0,
    mutationFn: (input: z.input<typeof checkoutStart>) =>
      requestCheckout("", input),
    onSuccess: (order) => {
      queryClient.setQueryData(
        ["customer", "checkout", customerId, order.id],
        order,
      );
      create.reset();
    },
    onError: (error) => {
      if (error instanceof CheckoutRequestError && error.status === 409)
        router.refresh();
    },
  });
  const existing = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => requestCheckout(`/${id}`, undefined, signal),
    enabled: id !== null && !create.isPending,
    retry: false,
  });
  const order = existing.data;

  useEffect(() => {
    if (
      !attempt ||
      !order ||
      order.status === "draft" ||
      order.id !== attempt ||
      appliedAttempt.current === order.id
    )
      return;
    appliedAttempt.current = order.id;
    useCartStore.getState().consumeCheckout(order.items);
    window.history.replaceState(null, "", `/checkout?order=${order.id}`);
  }, [attempt, order]);

  if (order)
    return (
      <CheckoutPayment
        key={order.id}
        order={order}
        onPayment={async (updated) => {
          await queryClient.cancelQueries({ queryKey: key, exact: true });
          queryClient.setQueryData(key, updated);
          void queryClient.invalidateQueries({ queryKey: ["catalog"] });
        }}
      />
    );

  const missingAttempt =
    attempt !== null &&
    existing.error instanceof CheckoutRequestError &&
    existing.error.status === 404;
  if (id && existing.isPending && create.isIdle)
    return <SiteLoader label="Loading your checkout…" />;

  if ((rawId && !id) || (existing.error && !missingAttempt && create.isIdle))
    return (
      <section className={styles.empty}>
        <p role="alert">
          {existing.error?.message ?? "Checkout order not found."}
        </p>
        <div className={styles.options}>
          {existing.error &&
            (existing.error instanceof CheckoutRequestError &&
            existing.error.status === 401 ? (
              <Button asChild variant="outline">
                <Link
                  href={`/login?next=checkout&${attempt ? "attempt" : "order"}=${id}`}
                >
                  Log in
                </Link>
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => void existing.refetch()}
              >
                Try again
              </Button>
            ))}
          <Button asChild variant="outline">
            <Link href="/orders">My orders</Link>
          </Button>
        </div>
      </section>
    );

  if (!deliveryRates)
    return (
      <section className={styles.empty}>
        <p role="alert">Delivery charges are temporarily unavailable.</p>
        <Button variant="outline" onClick={() => router.refresh()}>
          Try again
        </Button>
      </section>
    );

  return (
    <Checkout
      contact={contact}
      deliveryRates={deliveryRates}
      startingPayment={create.isPending}
      paymentError={create.error?.message}
      paymentLogin={
        create.error instanceof CheckoutRequestError &&
        create.error.status === 401 &&
        attempt
          ? `/login?next=checkout&attempt=${attempt}`
          : undefined
      }
      beginPayment={(delivery, items, total) => {
        const requestedId = id ?? crypto.randomUUID();
        // Keep the id before submitting so a lost response can be recovered after reload.
        window.history.replaceState(
          null,
          "",
          `/checkout?attempt=${requestedId}`,
        );
        create.mutate({ id: requestedId, delivery, items, total });
      }}
    />
  );
}
