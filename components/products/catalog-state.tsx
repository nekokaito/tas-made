"use client";

import type { ReactNode } from "react";
import type { useCatalog } from "@/lib/use-catalog";

export default function CatalogState({
  query,
  emptyMessage,
  children,
}: {
  query: ReturnType<typeof useCatalog>;
  emptyMessage?: string;
  children?: ReactNode;
}) {
  if (query.isPending)
    return (
      <p role="status" className="p-6 text-center text-muted-foreground">
        Loading products…
      </p>
    );
  if (query.isError)
    return (
      <div role="alert" className="p-6 text-center">
        <p>We couldn&apos;t load products. Please try again.</p>
        <button
          type="button"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
          className="mt-3 rounded-full bg-accent px-5 py-2 text-primary-foreground disabled:opacity-50"
        >
          {query.isFetching ? "Retrying…" : "Try again"}
        </button>
      </div>
    );
  if (emptyMessage && query.data.products.length === 0)
    return (
      <p role="status" className="p-6 text-center text-muted-foreground">
        {emptyMessage}
      </p>
    );
  return children;
}
