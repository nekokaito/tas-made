import { z } from "zod";

export const productSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().trim().min(1, "Enter a product name.").max(160),
  price: z
    .number()
    .finite()
    .min(0)
    .max(10000000)
    .refine(
      (value) => Math.abs(value * 100 - Math.round(value * 100)) < 0.00001,
      "Use at most two decimal places.",
    ),
  image: z
    .string()
    .trim()
    .max(500)
    .regex(
      /^\/(?!\/)[a-zA-Z0-9/_ .-]+\.(jpg|jpeg|png|webp|gif|avif)$/i,
      "Use a local image path, such as /1.jpg.",
    ),
  description: z.string().trim().max(5000).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  rating: z.number().min(0).max(5).optional(),
  isBestSeller: z.boolean().optional(),
});
