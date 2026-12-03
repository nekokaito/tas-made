"use client";

import type { CheckoutOrder } from "@/lib/checkout-payment";

export class CheckoutRequestError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function requestCheckout(
  path = "",
  payload?: object,
  signal?: AbortSignal,
): Promise<CheckoutOrder> {
  const response = await fetch(`/api/checkout${path}`, {
    method: payload ? "POST" : "GET",
    headers: payload ? { "Content-Type": "application/json" } : undefined,
    body: payload ? JSON.stringify(payload) : undefined,
    cache: "no-store",
    signal,
  });
  const data = await response.json();
  if (!response.ok)
    throw new CheckoutRequestError(
      response.status,
      data.error || "Checkout is unavailable. Please try again.",
    );
  return data;
}
