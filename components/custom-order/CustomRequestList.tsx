import Image from "next/image";
import { ArrowRight, ImagePlus, PackageOpen, Plus } from "lucide-react";
import { statusLabel, type CustomOrder } from "@/lib/custom-orders";
import styles from "@/components/custom-order/custom-order.module.css";

const requestDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Dhaka",
});

interface CustomRequestListProps {
  orders: CustomOrder[];
  onCreate: () => void;
  onSelect: (productCode: string) => void;
}
export default function CustomRequestList({
  orders,
  onCreate,
  onSelect,
}: CustomRequestListProps) {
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
      <button
        type="button"
        className={`${styles.primaryButton} ${styles.newRequestButton}`}
        onClick={onCreate}
      >
        <Plus size={17} aria-hidden="true" /> Start a custom order
      </button>
    </section>
  ) : (
    <section aria-labelledby="list-title">
      <div className={styles.listHeader}>
        <h2 id="list-title" className="loubag-font">
          Custom requests
        </h2>
        <button
          type="button"
          className={`${styles.primaryButton} ${styles.newRequestButton}`}
          onClick={onCreate}
        >
          <Plus size={17} aria-hidden="true" /> New request
        </button>
      </div>
      <ul className={styles.cards} role="list">
        {orders.map((order) => (
          <li key={order.id}>
            <button
              type="button"
              className={styles.card}
              onClick={() => onSelect(order.product_code)}
            >
              <span className={styles.cardImage}>
                {order.hasImage ? (
                  <Image
                    src={`/api/custom-orders/${order.id}/reference?size=thumbnail`}
                    alt=""
                    width={100}
                    height={100}
                    unoptimized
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
                  <span className={`${styles.status} ${styles[order.status]}`}>
                    {statusLabel(order.status)}
                  </span>
                  <span>
                    <span className="sr-only">Product ID </span>
                    {order.product_code}
                  </span>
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
        ))}
      </ul>
    </section>
  );
}
