export type ProductDraft = {
  values: Record<string, string | boolean>;
  file: File | null;
};

export function readProductDraft(
  form: FormData,
  savedFile: File | null,
): ProductDraft {
  const values: ProductDraft["values"] = {};
  for (const key of [
    "name",
    "category_id",
    "price",
    "stock",
    "description",
    "tags",
    "tag_input",
  ])
    values[key] = String(form.get(key) ?? "");
  for (const key of ["bestseller", "is_active"]) values[key] = form.has(key);
  const image = form.get("image");
  return {
    values,
    file: image instanceof File && image.size ? image : savedFile,
  };
}
