import Image from "next/image";
import { ArrowRight, ImagePlus, PackageOpen } from "lucide-react";
import type { CustomOrder } from "@/lib/custom-orders";
import styles from "@/components/custom-order/custom-order.module.css";
import { statusLabel } from "@/lib/custom-orders";
interface CustomRequestListProps {
  orders: CustomOrder[];
  onCreate: () => void;
  onSelect: (id: string) => void;
}
export default function CustomRequestList({
  orders,
  onCreate,
  onSelect,
}: CustomRequestListProps) {
  return orders.length === 0 ? (
    <section className={styles.empty} aria-labelledby="empty-title">
      <div className={styles.emptyIcon}>
        <PackageOpen size={35} strokeWidth={1.4} />
      </div>
      <p className={styles.eyebrow}>Something made just for you</p>
      <h2 id="empty-title" className="loubag-font">
        Try your first custom order.
      </h2>
      <p>
        Have an idea in mind? Save a few details and a reference picture to
        start your request.
      </p>
      <button className={styles.primaryButton} onClick={onCreate}>
        Start a custom order <ArrowRight size={18} />
      </button>
    </section>
  ) : (
    <section aria-labelledby="list-title">
      <div className={styles.listHeader}>
        <div>
          <h2 id="list-title" className="loubag-font">
            Custom requests
          </h2>
        </div>
        <button className={styles.primaryButton} onClick={onCreate}>
          New request <ArrowRight size={18} />
        </button>
      </div>
      <div className={styles.cards}>
        {orders.map((order) => (
          <button
            key={order.id}
            type="button"
            className={styles.card}
            onClick={() => {
              onSelect(order.id);
            }}
          >
            <div className={styles.cardImage}>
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
                <ImagePlus size={30} strokeWidth={1.2} />
              )}
            </div>
            <div className={styles.cardBody}>
              <span className={`${styles.status} ${styles[order.status]}`}>
                {statusLabel(order.status)}
              </span>
              <small>Product ID: {order.product_code}</small>
              <h3>{order.title}</h3>
              <p>{order.description}</p>
              <small>{new Date(order.created_at).toLocaleDateString()}</small>
            </div>
            <ArrowRight className={styles.cardArrow} size={20} />
          </button>
        ))}
      </div>
    </section>
  );
}
