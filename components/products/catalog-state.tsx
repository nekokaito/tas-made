"use client";

import type { ReactNode } from "react";
import type { useCatalog } from "@/hooks/useCatalog";
import SiteLoader from "@/components/shared/site-loader";

export default function CatalogState({
  query,
  emptyMessage,
  loading,
  children,
}: {
  query: ReturnType<typeof useCatalog>;
  emptyMessage?: string;
  loading?: ReactNode;
  children?: ReactNode;
}) {
  if (query.isPending)
    return (
      loading ?? (
        <SiteLoader inline label="Gathering your handmade favorites…" />
      )
    );
  if (query.isError && !query.data)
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
  if (emptyMessage && query.data?.products.length === 0)
    return (
      <p role="status" className="p-6 text-center text-muted-foreground">
        {emptyMessage}
      </p>
    );
  return children;
}
