import { productHref } from "@/lib/product-url";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useCartStore } from "@/lib/cart-store";
import type { Product } from "@/types/product";
import type { CustomOrder } from "@/lib/custom-orders";
import styles from "@/components/custom-order/custom-order.module.css";
import BagTrigger from "@/components/shared/bag-trigger";
import RequestContact from "@/components/custom-order/RequestContact";
import { ReferencePhoto } from "@/components/shared/reference-photo";
import { productFromCustomOrder, statusLabel } from "@/lib/custom-orders";
interface CustomRequestDetailProps {
  selected: CustomOrder;
  products: Product[];
  saving: boolean;
  reviewProposal: (status: "accepted" | "declined") => Promise<void>;
  onBack: () => void;
  standalone?: boolean;
}
export default function CustomRequestDetail({
  selected,
  products,
  saving,
  reviewProposal,
  onBack,
  standalone,
}: CustomRequestDetailProps) {
  const addCustomOrderItem = useCartStore((state) => state.addCustomOrderItem);
  const bagItems = useCartStore((state) => state.items);
  const referenceProduct = products.find(
    (product) => product.id === selected.reference_product_id,
  );
  const Heading = standalone ? "h1" : "h2";
  return (
    <section className={styles.panel} aria-labelledby="detail-title">
      <button type="button" className="back-button" onClick={onBack}>
        <ArrowLeft size={16} aria-hidden="true" /> All requests
      </button>
      <div className={styles.detailHeading}>
        <div>
          <p className={styles.date}>Product ID: {selected.product_code}</p>
          <Heading id="detail-title" className="loubag-font">
            {selected.title}
          </Heading>
        </div>
        <span className={`${styles.status} ${styles[selected.status]}`}>
          {statusLabel(selected.status)}
        </span>
      </div>
      <p className={styles.date}>
        Sent{" "}
        {new Date(selected.created_at).toLocaleDateString(undefined, {
          year: "numeric",
          month: "long",
          day: "numeric",
        })}
      </p>
      {selected.hasImage && (
        <ReferencePhoto
          src={`/api/custom-orders/${selected.id}/reference`}
          fullSizeSrc={`/api/custom-orders/${selected.id}/reference?size=original`}
          alt="Your reference for this custom order"
          className={styles.detailPhoto}
        />
      )}
      <div className={styles.detailGrid}>
        <div>
          <h3>Your idea</h3>
          <p className={styles.multiline}>{selected.description}</p>
        </div>
        <div>
          <h3>Reference product</h3>
          {referenceProduct ? (
            <Link
              href={productHref(referenceProduct)}
              className={styles.productLink}
            >
              <Image
                src={referenceProduct.image}
                alt=""
                width={56}
                height={56}
              />
              {referenceProduct.name}
              <ArrowRight size={16} />
            </Link>
          ) : (
            <p>None selected</p>
          )}
        </div>
      </div>
      <div className={styles.response}>
        {selected.status === "pending" && (
          <>
            <h3>We have your idea ♡</h3>
            <p>
              Your idea is pending review. Our team will review the details and
              send you a proposal or a note.
            </p>
          </>
        )}
        {selected.status === "quoted" && (
          <>
            <h3>Your proposal is ready</h3>
            {selected.admin_note && <p>{selected.admin_note}</p>}
            <p className={styles.price}>
              Quoted cost: ৳{selected.quoted_price?.toLocaleString()}
            </p>
            <p>
              Accept this proposal to add your custom piece to your bag. Once
              accepted, the request cannot be cancelled.
            </p>
            <button
              type="button"
              className={styles.primaryButton}
              disabled={saving}
              onClick={() => void reviewProposal("accepted")}
            >
              {saving ? "Accepting…" : "Accept proposal and add to bag"}{" "}
              <ArrowRight size={18} />
            </button>
            <button
              type="button"
              className={styles.cancelButton}
              disabled={saving}
              onClick={() => void reviewProposal("declined")}
            >
              Decline proposal
            </button>
          </>
        )}
        {selected.status === "rejected" && (
          <>
            <h3>We can&apos;t make this one</h3>
            <p>
              {selected.admin_note ||
                "This request was declined. You can always send us another idea."}
            </p>
          </>
        )}
        {selected.status === "accepted" && (
          <>
            <h3>Proposal accepted!</h3>
            {selected.admin_note && <p>{selected.admin_note}</p>}
            <p className={styles.price}>
              Agreed cost:{" "}
              {selected.quoted_price === null
                ? "Awaiting quote"
                : `৳${selected.quoted_price.toLocaleString()}`}
            </p>
            {bagItems.some(
              (item) => item.product.customOrderId === selected.id,
            ) ? (
              <BagTrigger className={styles.bagLink}>
                View in your bag <ArrowRight size={16} />
              </BagTrigger>
            ) : (
              <button
                type="button"
                className={styles.bagLink}
                onClick={() =>
                  addCustomOrderItem(productFromCustomOrder(selected, products))
                }
              >
                Add back to bag <ArrowRight size={16} />
              </button>
            )}
            <p className={styles.lockedNote}>
              This request cannot be cancelled here.
            </p>
          </>
        )}
        {selected.status === "declined" && (
          <>
            <h3>Proposal declined</h3>
            <p>You declined this proposal. You can send us another idea.</p>
          </>
        )}
        {selected.status === "ordered" && (
          <>
            <h3>Custom piece ordered</h3>
            <p>This request has already been ordered.</p>
          </>
        )}
        <RequestContact status={selected.status} />
      </div>
    </section>
  );
}
