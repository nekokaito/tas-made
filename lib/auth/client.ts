"use client";
import { notifySessionChanged } from "./session-store";

export class AuthRequestError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function authRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`/api/auth/${path}`, {
    ...options,
    cache: "no-store",
  });
  const data = await response.json();
  if (
    response.status === 401 ||
    (response.ok &&
      ["session", "signup"].includes(path) &&
      options.method &&
      options.method !== "GET")
  )
    notifySessionChanged();
  if (!response.ok)
    throw new AuthRequestError(
      response.status,
      data.error || "We couldn't complete that request. Please try again.",
    );
  return data as T;
}
