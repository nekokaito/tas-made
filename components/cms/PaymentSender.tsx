import { CustomerThumbnail } from "@/components/cms/customer-thumbnail";
import { display, type CmsRow } from "@/lib/cms/client";

interface PaymentSenderProps {
  payment: CmsRow;
}

export default function PaymentSender({ payment }: PaymentSenderProps) {
  const profile = payment.sender_profile;
  const sender =
    profile && typeof profile === "object" && !Array.isArray(profile)
      ? profile
      : null;
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      {sender && (
        <CustomerThumbnail
          imageUrl={sender.image_url}
          alt="Order customer profile picture"
        />
      )}
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <p className="font-medium">{display(payment.sender_number)}</p>
        {sender?.name && (
          <p className="text-xs text-muted-foreground">
            {display(sender.name)}
          </p>
        )}
      </div>
    </div>
  );
}
