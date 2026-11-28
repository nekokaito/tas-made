"use client";

export async function authRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`/api/auth/${path}`, {
    ...options,
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok)
    throw new Error(
      data.error || "We couldn't complete that request. Please try again.",
    );
  return data as T;
}
