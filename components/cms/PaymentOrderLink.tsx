import Link from "next/link";

interface PaymentOrderLinkProps {
  orderNumber: unknown;
}

export default function PaymentOrderLink({
  orderNumber,
}: PaymentOrderLinkProps) {
  if (typeof orderNumber !== "string" || !orderNumber.trim()) return "—";
  return (
    <Link
      href={{ pathname: "/cms/orders", query: { orderNumber } }}
      className="font-medium text-[#69457d] underline decoration-[#b794c9] underline-offset-4 hover:decoration-current focus-visible:rounded-sm [overflow-wrap:anywhere]"
    >
      {orderNumber}
    </Link>
  );
}
