"use client";
import ProductGrid from "@/components/products/product-grid";
import CatalogState from "@/components/products/catalog-state";
import { useCatalog } from "@/hooks/useCatalog";
import styles from "./home.module.css";

export default function NewArrivals() {
  const catalog = useCatalog();
  const { data } = catalog;
  const products = data?.products ?? [];
  const latestProducts = products.slice(0, 4);

  return (
    <section
      className={`${styles.section} ${styles.arrivals}`}
      aria-labelledby="arrivals-title"
    >
      <div className={styles.sectionHeading}>
        <div>
          <h2 id="arrivals-title" className="loubag-font">
            New arrivals
          </h2>
        </div>
      </div>
      <div className="-mx-4 md:-mx-8">
        <CatalogState
          query={catalog}
          emptyMessage="New products are coming soon."
        >
          <ProductGrid products={latestProducts} />
        </CatalogState>
      </div>
    </section>
  );
}
