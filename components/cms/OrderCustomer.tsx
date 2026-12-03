import { CustomerThumbnail } from "@/components/cms/customer-thumbnail";
import { display, type CmsRow } from "@/lib/cms/client";

interface OrderCustomerProps {
  order: CmsRow;
  profile?: CmsRow[string];
}

export default function OrderCustomer({
  order,
  profile = order.customer_profile,
}: OrderCustomerProps) {
  const imageUrl =
    profile && typeof profile === "object" && !Array.isArray(profile)
      ? profile.image_url
      : null;
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <CustomerThumbnail imageUrl={imageUrl} />
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <p className="font-medium">{display(order.customer_name)}</p>
        <p className="text-xs text-muted-foreground">
          {display(order.customer_phone)}
        </p>
      </div>
    </div>
  );
}
