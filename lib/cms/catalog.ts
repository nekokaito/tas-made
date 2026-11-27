import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import seed from "@/test/product";
import { productSchema } from "./product-schema";
import type { Product } from "@/types/product";

const directory = process.env.CMS_DATA_DIR || path.join(process.cwd(), "data");
const filename = path.join(directory, "products.json");
export function snapshot(products: Product[]) {
  return {
    products,
    revision: createHash("sha256")
      .update(JSON.stringify(products))
      .digest("hex"),
  };
}
export async function readCatalog() {
  try {
    const parsed = productSchema
      .array()
      .parse(JSON.parse(await readFile(filename, "utf8")));
    return snapshot(parsed);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT")
      return snapshot(seed);
    throw error;
  }
}
const state = globalThis as typeof globalThis & {
  catalogWrite?: Promise<unknown>;
};
export function mutateCatalog(id: number, revision: string, product?: Product) {
  const operation = (state.catalogWrite || Promise.resolve())
    .catch(() => {})
    .then(async () => {
      const current = await readCatalog();
      if (current.revision !== revision) throw new Error("CONFLICT");
      if (!current.products.some((item) => item.id === id))
        throw new Error("NOT_FOUND");
      const products = product
        ? current.products.map((item) => (item.id === id ? product : item))
        : current.products.filter((item) => item.id !== id);
      await mkdir(directory, { recursive: true });
      const temporary = path.join(directory, `products-${randomUUID()}.tmp`);
      await writeFile(temporary, JSON.stringify(products, null, 2), "utf8");
      await rename(temporary, filename);
      return snapshot(products);
    });
  state.catalogWrite = operation;
  return operation;
}
