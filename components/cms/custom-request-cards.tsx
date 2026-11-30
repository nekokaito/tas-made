import type { ReactNode } from "react";
import { ReferencePhoto } from "@/components/share/reference-photo";
import { display, type CmsRow } from "./client";
import { RequestCustomer } from "./request-customer";

export function CustomRequestCards({
  rows,
  renderActions,
}: {
  rows: CmsRow[];
  renderActions: (row: CmsRow) => ReactNode;
}) {
  return (
    <ul
      aria-label="Custom requests"
      className="grid min-w-0 gap-4 p-3 sm:grid-cols-2 sm:p-4 md:hidden"
    >
      {rows.map((row) => (
        <li
          key={row.id}
          className="min-w-0 space-y-4 rounded-2xl border bg-white p-4 shadow-sm"
        >
          <div className="flex min-w-0 items-start gap-3">
            {row.reference_image_public_id ? (
              <ReferencePhoto
                src={`/api/cms/reference/${row.id}?size=thumbnail`}
                fullSizeSrc={`/api/cms/reference/${row.id}?size=original`}
                alt="Customer reference"
                className="size-20 shrink-0 bg-muted"
              />
            ) : (
              <span className="flex size-20 shrink-0 items-center justify-center rounded-lg bg-muted text-xs text-muted-foreground">
                No image
              </span>
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <p className="break-all font-mono text-xs text-muted-foreground">
                {display(row.product_code)}
              </p>
              <h2 className="text-base font-semibold [overflow-wrap:anywhere]">
                {display(row.title)}
              </h2>
              <p className="text-xs capitalize text-muted-foreground">
                {display(row.status, "status")}
              </p>
            </div>
          </div>
          <div className="space-y-2 border-t pt-3">
            <h3 className="text-xs font-medium text-muted-foreground">
              Requested by
            </h3>
            <RequestCustomer
              customer={row.customer}
              ordered={row.status === "ordered"}
            />
          </div>
          <dl className="grid min-w-0 gap-3 rounded-lg bg-muted/50 p-3 text-sm">
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">Quoted price</dt>
              <dd className="mt-1 [overflow-wrap:anywhere]">
                {display(row.quoted_price, "quoted_price")}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">
                Requested on (Dhaka)
              </dt>
              <dd className="mt-1 [overflow-wrap:anywhere]">
                {display(row.created_at, "created_at")}
              </dd>
            </div>
          </dl>
          {renderActions(row)}
        </li>
      ))}
    </ul>
  );
}
