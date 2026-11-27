import { authenticated, sameOrigin } from "@/lib/cms/auth";
import { mutateCatalog } from "@/lib/cms/catalog";
import { productSchema } from "@/lib/cms/product-schema";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };
async function mutate(request: Request, context: Context, deleting: boolean) {
  if (!sameOrigin(request))
    return Response.json({ error: "Invalid request origin." }, { status: 403 });
  if (!(await authenticated()))
    return Response.json(
      { error: "Your session expired. Sign in again." },
      { status: 401 },
    );
  const id = Number((await context.params).id);
  const revision = request.headers.get("if-match");
  if (!Number.isSafeInteger(id) || id <= 0 || !revision)
    return Response.json(
      { error: "Invalid product or missing catalog revision." },
      { status: 400 },
    );
  try {
    const product = deleting
      ? undefined
      : productSchema.safeParse(await request.json());
    if (product && (!product.success || product.data.id !== id))
      return Response.json(
        {
          error: product.success
            ? "Product ID cannot change."
            : product.error.issues[0].message,
        },
        { status: 400 },
      );
    return Response.json(
      await mutateCatalog(
        id,
        revision,
        product?.success ? product.data : undefined,
      ),
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const status =
      message === "CONFLICT"
        ? 409
        : message === "NOT_FOUND"
          ? 404
          : error instanceof SyntaxError
            ? 400
            : 500;
    return Response.json(
      {
        error:
          status === 409
            ? "The catalog changed. Reload products and try again."
            : status === 404
              ? "Product no longer exists."
              : status === 400
                ? "Invalid product data."
                : "Could not save the catalog. Please try again.",
      },
      { status },
    );
  }
}
export function PUT(request: Request, context: Context) {
  return mutate(request, context, false);
}
export function DELETE(request: Request, context: Context) {
  return mutate(request, context, true);
}
