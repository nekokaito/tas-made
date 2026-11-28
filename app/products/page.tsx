"use client";

import { useState } from "react";
import { Search } from "lucide-react";

import ProductGrid from "@/components/products/product-grid";
import CatalogState from "@/components/products/catalog-state";
import { useCatalog } from "@/lib/use-catalog";

export default function ProductsPage() {
  const catalog = useCatalog();
  const { data } = catalog;
  const products = data?.products ?? [];
  const [activeCategory, setActiveCategory] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const categories = Array.from(
    new Map(
      products.flatMap((product) =>
        product.category
          ? [[product.category.id, product.category] as const]
          : [],
      ),
    ).values(),
  ).sort((a, b) => a.name.localeCompare(b.name));
  const query = searchQuery.trim().toLowerCase();
  const filteredProducts = products.filter(
    (product) =>
      (!activeCategory || product.categoryId === activeCategory) &&
      (product.name.toLowerCase().includes(query) ||
        product.description?.toLowerCase().includes(query) ||
        product.tags?.some((tag) => tag.toLowerCase().includes(query))),
  );

  return (
    <div className="min-h-screen bg-transparent flex flex-col">
      <main className="flex-1 overflow-y-auto pb-24 md:pb-8">
        {/* Search Bar */}
        <div className="px-4 md:px-8 py-4 md:py-6">
          <div className="flex items-center gap-3 bg-secondary rounded-full px-4 py-3 md:py-4">
            <Search className="w-6 h-6 md:w-5 md:h-5 text-primary shrink-0" />
            <input
              type="search"
              aria-label="Search products"
              placeholder="Search products"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="flex-1 bg-transparent outline-none text-foreground placeholder:text-muted-foreground text-sm md:text-base"
            />
          </div>
        </div>

        {/* Category Tabs */}
        <div className="px-4 md:px-8 py-4 md:py-6">
          <div className="flex gap-6 md:gap-8 overflow-x-auto pb-2">
            {[{ id: "", name: "All products" }, ...categories].map(
              (category) => (
                <button
                  key={category.id}
                  onClick={() => setActiveCategory(category.id)}
                  aria-pressed={activeCategory === category.id}
                  className={`whitespace-nowrap pb-2 text-sm md:text-base font-medium transition-colors ${
                    activeCategory === category.id
                      ? "text-foreground border-b-2 border-primary"
                      : "text-muted-foreground"
                  }`}
                >
                  {category.name}
                </button>
              ),
            )}
          </div>
        </div>

        <CatalogState
          query={catalog}
          emptyMessage="No products are available yet."
        >
          {filteredProducts.length > 0 ? (
            <ProductGrid products={filteredProducts} />
          ) : (
            <p
              className="px-4 py-8 text-center text-muted-foreground md:px-8"
              role="status"
            >
              No products match your search or category.
            </p>
          )}
        </CatalogState>
      </main>
    </div>
  );
}
