"use client";
import { notifySessionChanged } from "./session-store";

export class AuthRequestError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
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
    (response.status === 401 && path !== "recovery") ||
    (response.ok &&
      ((path === "session" &&
        ["POST", "DELETE"].includes(options.method ?? "")) ||
        (path === "verification" && options.method === "PUT")))
  )
    notifySessionChanged();
  if (!response.ok)
    throw new AuthRequestError(
      response.status,
      data.error || "We couldn't complete that request. Please try again.",
      data.code,
    );
  return data as T;
}
