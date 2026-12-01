import type { Product } from "@/types/product";

export function catalogCategories(products: Product[]) {
  return Array.from(
    new Map(
      products.flatMap((product) =>
        product.category
          ? [[product.category.id, product.category] as const]
          : [],
      ),
    ).values(),
  ).sort((a, b) => a.name.localeCompare(b.name));
}

export function filterCatalog(
  products: Product[],
  activeCategory: string,
  searchQuery: string,
) {
  const query = searchQuery.trim().toLowerCase();
  return products.filter(
    (product) =>
      (!activeCategory || product.categoryId === activeCategory) &&
      (product.name.toLowerCase().includes(query) ||
        product.description?.toLowerCase().includes(query) ||
        product.tags?.some((tag) => tag.toLowerCase().includes(query))),
  );
}
