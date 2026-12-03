import { productHref } from "@/lib/product-url";
import CustomerAvatar from "@/components/auth/customer-avatar";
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

const sentDate = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeZone: "Asia/Dhaka",
});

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
  const productCode = selected.is_product_request
    ? referenceProduct?.productCode
    : selected.product_code;
  const Heading = standalone ? "h1" : "h2";
  const Subheading = standalone ? "h2" : "h3";
  return (
    <section className={styles.letter} aria-labelledby="detail-title">
      {!standalone && (
        <button type="button" className="back-button" onClick={onBack}>
          <ArrowLeft size={16} aria-hidden="true" /> All requests
        </button>
      )}
      <header className={styles.detailHeading}>
        <div className={styles.letterMeta}>
          {productCode && (
            <p className={styles.letterCode}>Product ID: {productCode}</p>
          )}
          <span className={`${styles.status} ${styles[selected.status]}`}>
            {statusLabel(selected.status)}
          </span>
        </div>
        <Heading id="detail-title" className="loubag-font">
          {selected.title}
        </Heading>
        <p className={styles.date}>
          Sent{" "}
          <time dateTime={selected.created_at}>
            {sentDate.format(new Date(selected.created_at))}
          </time>
        </p>
      </header>
      <div className={styles.detailGrid}>
        <div className={styles.letterBody}>
          <div className={styles.ideaHeading}>
            <CustomerAvatar showNameTooltip />
            <Subheading>
              {selected.is_product_request ? "Product request" : "Idea"}
            </Subheading>
          </div>
          <p className={styles.multiline}>{selected.description}</p>
          <Subheading>
            {selected.is_product_request ? "Requested product" : "Reference product"}
          </Subheading>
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
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          ) : (
            <p>None selected</p>
          )}
        </div>
        {selected.hasImage && (
          <figure className={styles.photoMount}>
            <ReferencePhoto
              src={`/api/custom-orders/${selected.id}/reference`}
              fullSizeSrc={`/api/custom-orders/${selected.id}/reference?size=original`}
              alt="Your reference for this custom order"
              className={styles.detailPhoto}
            />
            <figcaption>Reference photo</figcaption>
          </figure>
        )}
      </div>
      <div className={styles.response}>
        {selected.status === "pending" && (
          <>
            <Subheading>
              {selected.is_product_request ? "Request received" : "We have your idea ♡"}
            </Subheading>
            <p>
              {selected.is_product_request
                ? "We’ll check whether we can make this product again and send you a quote or a note."
                : "Your idea is pending review. Our team will review the details and send you a proposal or a note."}
            </p>
          </>
        )}
        {selected.status === "quoted" && (
          <>
            <Subheading>Your proposal is ready</Subheading>
            {selected.admin_note && <p>{selected.admin_note}</p>}
            <p className={styles.price}>
              Quoted cost: ৳{selected.quoted_price?.toLocaleString()}
            </p>
            <p>
              Accept this proposal to add your custom piece to your bag. Once
              accepted, the request cannot be cancelled.
            </p>
            <div className={styles.proposalActions}>
              <button
                type="button"
                className={styles.primaryButton}
                disabled={saving}
                onClick={() => void reviewProposal("accepted")}
              >
                {saving ? "Accepting…" : "Accept proposal and add to bag"}
                <ArrowRight size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={styles.cancelButton}
                disabled={saving}
                onClick={() => void reviewProposal("declined")}
              >
                Decline proposal
              </button>
            </div>
          </>
        )}
        {selected.status === "rejected" && (
          <>
            <Subheading>We can&apos;t make this one</Subheading>
            <p>
              {selected.admin_note ||
                "This request was declined. You can always send us another idea."}
            </p>
          </>
        )}
        {selected.status === "accepted" && (
          <>
            <Subheading>Proposal accepted!</Subheading>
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
            <Subheading>Proposal declined</Subheading>
            <p>You declined this proposal. You can send us another idea.</p>
          </>
        )}
        {selected.status === "ordered" && (
          <>
            <Subheading>Custom piece ordered</Subheading>
            <p>This request has already been ordered.</p>
          </>
        )}
        <RequestContact status={selected.status} />
      </div>
    </section>
  );
}
