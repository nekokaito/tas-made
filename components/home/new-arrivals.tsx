"use client";

import { useEffect, useRef } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import ProductGrid from "@/components/products/product-grid";
import CatalogState from "@/components/products/catalog-state";
import SiteLoader from "@/components/shared/site-loader";
import { useCatalog } from "@/hooks/useCatalog";
import styles from "./home.module.css";

export default function NewArrivals() {
  const catalog = useCatalog();
  const { data } = catalog;
  const products = data?.products ?? [];
  const latestProducts = products.slice(0, 4);
  const section = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!section.current) return;

    // A late catalog response can move the scroll triggers below this section.
    const observer = new ResizeObserver(() => ScrollTrigger.refresh());
    observer.observe(section.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={section}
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
          loading={
            <SiteLoader
              className={styles.catalogLoader}
              label="Loading the homepage…"
            />
          }
        >
          <ProductGrid products={latestProducts} />
        </CatalogState>
      </div>
    </section>
  );
}
