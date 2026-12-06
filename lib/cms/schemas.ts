import { z } from "zod";
import { moderatedText } from "@/lib/moderated-text";

export const money = z
  .number()
  .finite()
  .min(0)
  .max(99999999.99)
  .refine(
    (value) => Math.abs(value * 100 - Math.round(value * 100)) < 0.00001,
    "Use at most two decimal places.",
  );
const name = z.string().trim().min(1).max(160);
const note = moderatedText(z.string().trim().max(5000), "note").default("");
export const PRODUCT_NAME_MAX_LENGTH = 28;
export const PRODUCT_DESCRIPTION_MAX_LENGTH = 124;
export const uuid = z.string().uuid();
export const categoryInput = z
  .object({
    name: moderatedText(name, "category name"),
    slug: moderatedText(
      z
        .string()
        .trim()
        .min(1)
        .max(180)
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
      "category slug",
    ),
  })
  .strict();
export const productInput = z
  .object({
    name: moderatedText(
      name.max(
        PRODUCT_NAME_MAX_LENGTH,
        "Product name must be 28 characters or fewer.",
      ),
      "product name",
    ),
    category_id: uuid,
    description: moderatedText(
      z
        .string()
        .trim()
        .max(
          PRODUCT_DESCRIPTION_MAX_LENGTH,
          "Product description must be 124 characters or fewer.",
        ),
      "description",
    ).default(""),
    tags: z
      .array(moderatedText(z.string().trim().min(1).max(40), "tag"))
      .max(20)
      .transform((tags) => [
        ...new Map(tags.map((tag) => [tag.toLowerCase(), tag])).values(),
      ]),
    bestseller: z.boolean(),
    stock: z.number().int().min(0).max(2147483647),
    price: money,
    is_active: z.boolean(),
    updated_at: z.string().datetime({ offset: true }).optional(),
  })
  .strict();
export const blockInput = z
  .object({ is_blocked: z.boolean(), reason: note })
  .strict()
  .refine(
    (value) => !value.is_blocked || value.reason.length > 0,
    "A blocking reason is required.",
  );
export const quoteInput = z
  .object({
    status: z.enum(["quoted", "rejected"]),
    quoted_price: money.nullable(),
    admin_note: note,
  })
  .strict()
  .refine(
    (value) => value.status !== "quoted" || value.quoted_price !== null,
    "Enter a quoted price.",
  )
  .refine(
    (value) => value.status !== "rejected" || value.admin_note.length > 0,
    "Enter a rejection reason.",
  );
export const orderInput = z
  .object({ status: z.enum(["completed", "not_completed"]), reason: note })
  .strict()
  .refine(
    (value) => value.status !== "not_completed" || value.reason.length > 0,
    "Enter a reason.",
  );
export const paymentInput = z
  .object({
    status: z.enum(["verified", "rejected"]),
    reason: note,
    confirmed: z.boolean(),
  })
  .strict()
  .refine(
    (value) => value.status !== "verified" || value.confirmed,
    "Independently check the provider transaction before verification.",
  )
  .refine(
    (value) => value.status !== "rejected" || value.reason.length > 0,
    "Enter a rejection reason.",
  );
export const paymentMethodInput = z
  .object({
    provider: z.enum(["bkash", "nagad"]),
    account_name: moderatedText(name, "account name"),
    account_number: z
      .string()
      .regex(
        /^01[3-9][0-9]{8}$/,
        "Enter an 11-digit Bangladeshi mobile number.",
      ),
    account_type: z.enum(["merchant", "business", "personal"]),
    is_active: z.boolean(),
  })
  .strict();
export const profileInput = z
  .object({
    name: moderatedText(name, "profile name"),
    phone: z.string().trim().max(30),
  })
  .strict();
export const loginInput = z
  .object({
    email: z.string().trim().email().max(254),
    password: z.string().min(1).max(1024),
  })
  .strict();

export const resources = [
  "products",
  "categories",
  "users",
  "custom-orders",
  "orders",
  "payments",
  "payment-methods",
] as const;
export type Resource = (typeof resources)[number];
export const resourceInput = z.enum(resources);

export function slugify(value: string) {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function dateRange(search: URLSearchParams) {
  const end = new Date();
  const from =
    search.get("from") ||
    new Date(end.getTime() - 29 * 86400000).toLocaleDateString("en-CA", {
      timeZone: "Asia/Dhaka",
    });
  const to =
    search.get("to") ||
    end.toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
  if (![from, to].every((value) => /^\d{4}-\d{2}-\d{2}$/.test(value)))
    throw new Error("Choose valid dates.");
  const start = new Date(`${from}T00:00:00+06:00`);
  const lastDay = new Date(`${to}T00:00:00+06:00`);
  for (const [date, value] of [
    [start, from],
    [lastDay, to],
  ] as const) {
    if (
      !Number.isFinite(+date) ||
      new Date(+date + 6 * 3600000).toISOString().slice(0, 10) !== value
    )
      throw new Error("Choose valid calendar dates.");
  }
  const finish = new Date(+lastDay + 86400000);
  if (
    !Number.isFinite(+start) ||
    !Number.isFinite(+finish) ||
    start >= finish ||
    +finish - +start > 366 * 86400000
  ) {
    throw new Error("Choose a date range of at most 366 days.");
  }
  return { from: start.toISOString(), to: finish.toISOString() };
}
