import type { Json } from "@/types/database";
import { CustomerThumbnail } from "./customer-thumbnail";

export function RequestCustomer({
  customer,
  ordered = false,
}: {
  customer: Json | undefined;
  ordered?: boolean;
}) {
  if (!customer || typeof customer !== "object" || Array.isArray(customer)) {
    return (
      <p className="text-sm text-muted-foreground">Customer unavailable.</p>
    );
  }
  const name =
    typeof customer.name === "string" ? customer.name : "Unnamed customer";
  return (
    <div className="flex min-w-0 items-start gap-3 text-sm">
      <CustomerThumbnail imageUrl={customer.image_url} />
      <div className="min-w-0 space-y-1 [overflow-wrap:anywhere]">
        <p className="font-medium">{name}</p>
        {typeof customer.email === "string" && <p>{customer.email}</p>}
        {typeof customer.phone === "string" && <p>{customer.phone}</p>}
        {ordered && (
          <p className="text-xs text-muted-foreground">Ordered by: {name}</p>
        )}
      </div>
    </div>
  );
}
