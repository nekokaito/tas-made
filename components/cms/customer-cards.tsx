import type { ReactNode } from "react";
import { display, type CmsRow } from "@/lib/cms/client";
import { CustomerThumbnail } from "./customer-thumbnail";

export function CustomerCards({
  rows,
  renderActions,
}: {
  rows: CmsRow[];
  renderActions: (row: CmsRow) => ReactNode;
}) {
  return (
    <ul
      aria-label="Customers"
      className="grid min-w-0 gap-4 p-3 sm:grid-cols-2 sm:p-4 md:hidden"
    >
      {rows.map((row) => (
        <li
          key={row.id}
          className="min-w-0 space-y-4 rounded-2xl border bg-white p-4 shadow-sm"
        >
          <div className="flex min-w-0 items-start gap-3">
            <CustomerThumbnail imageUrl={row.image_url} />
            <div className="min-w-0 flex-1 space-y-2">
              <h2 className="text-base font-semibold [overflow-wrap:anywhere]">
                {display(row.name)}
              </h2>
              <span
                className={`inline-block rounded-full px-2 py-1 text-xs font-medium ${row.is_blocked ? "bg-red-50 text-red-800" : "bg-green-50 text-green-800"}`}
              >
                {row.is_blocked ? "Blocked" : "Active"}
              </span>
            </div>
          </div>
          <dl className="grid min-w-0 gap-3 rounded-lg bg-muted/50 p-3 text-sm">
            {[
              ["email", "Email"],
              ["phone", "Phone"],
              ["created_at", "Registered (Dhaka)"],
            ].map(([key, title]) => (
              <div key={key} className="min-w-0">
                <dt className="text-xs text-muted-foreground">{title}</dt>
                <dd className="mt-1 [overflow-wrap:anywhere]">
                  {display(row[key], key)}
                </dd>
              </div>
            ))}
          </dl>
          {renderActions(row)}
        </li>
      ))}
    </ul>
  );
}
