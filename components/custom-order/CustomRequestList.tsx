import Image from "next/image";
import { ArrowRight, ImagePlus, PackageOpen, Plus } from "lucide-react";
import SparkleButton from "@/components/shared/SparkleButton";
import { statusLabel, type CustomOrder } from "@/lib/custom-orders";
import type { Product } from "@/types/product";
import styles from "@/components/custom-order/custom-order.module.css";

const requestDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Dhaka",
});

interface CustomRequestListProps {
  orders: CustomOrder[];
  onCreate?: () => void;
  onSelect: (productCode: string) => void;
  isProductRequestList?: boolean;
  referenceProducts?: Product[];
}
export default function CustomRequestList({
  orders,
  onCreate,
  onSelect,
  isProductRequestList = false,
  referenceProducts = [],
}: CustomRequestListProps) {
  const heading = isProductRequestList ? "Product requests" : "Custom requests";
  const headingId = isProductRequestList ? "product-requests" : "list-title";
  if (isProductRequestList && orders.length === 0) {
    return (
      <section aria-labelledby={headingId}>
        <h2 id={headingId} className="loubag-font">
          {heading}
        </h2>
      </section>
    );
  }

  return orders.length === 0 ? (
    <section className={styles.empty} aria-labelledby="empty-title">
      <div className={styles.emptyIcon}>
        <PackageOpen size={35} strokeWidth={1.4} aria-hidden="true" />
      </div>
      <h2 id="empty-title" className="loubag-font">
        Try your first custom order.
      </h2>
      <p>
        Have an idea in mind? Save a few details and a reference picture to
        start your request.
      </p>
      <SparkleButton
        className={`${styles.primaryButton} ${styles.newRequestButton}`}
        onClick={onCreate}
      >
        <Plus size={17} aria-hidden="true" /> Start a custom order
      </SparkleButton>
    </section>
  ) : (
    <section aria-labelledby={headingId}>
      <div className={styles.listHeader}>
        <h2 id={headingId} className="loubag-font">
          {heading}
        </h2>
        {onCreate && (
          <button
            type="button"
            className={`${styles.primaryButton} ${styles.newRequestButton}`}
            onClick={onCreate}
          >
            <Plus size={17} aria-hidden="true" /> New request
          </button>
        )}
      </div>
      <ul className={styles.cards} role="list">
        {orders.map((order) => {
          const product = order.is_product_request
            ? referenceProducts.find(
                (item) => item.id === order.reference_product_id,
              )
            : undefined;
          const code = order.is_product_request
            ? product?.productCode
            : order.product_code;
          const image =
            product?.image ||
            (order.hasImage
              ? `/api/custom-orders/${order.id}/reference?size=thumbnail`
              : undefined);

          return (
            <li key={order.id}>
              <button
                type="button"
                className={styles.card}
                data-sound-effect="select"
                onClick={() => onSelect(order.product_code)}
              >
                <span className={styles.cardImage}>
                  {image ? (
                    <Image
                      src={image}
                      alt=""
                      width={100}
                      height={100}
                      unoptimized={!product?.image}
                      className={styles.photo}
                    />
                  ) : (
                    <ImagePlus size={25} strokeWidth={1.2} aria-hidden="true" />
                  )}
                </span>
                <span className={styles.cardBody}>
                  <span className={styles.cardTitle}>{order.title}</span>
                  <span className={styles.cardDescription}>
                    {order.description}
                  </span>
                  <span className={styles.cardMeta}>
                    <span
                      className={`${styles.status} ${styles[order.status]}`}
                    >
                      {statusLabel(order.status)}
                    </span>
                    {code && (
                      <span>
                        <span className="sr-only">Product ID </span>
                        {code}
                      </span>
                    )}
                    <time dateTime={order.created_at}>
                      {requestDate.format(new Date(order.created_at))}
                    </time>
                  </span>
                </span>
                <ArrowRight
                  className={styles.cardArrow}
                  size={18}
                  aria-hidden="true"
                />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
