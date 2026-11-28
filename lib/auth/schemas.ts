import { z } from "zod";

const email = z
  .string()
  .trim()
  .email("Enter a valid email address.")
  .max(254)
  .toLowerCase();
export const customerLoginInput = z
  .object({
    email,
    password: z.string().min(1, "Enter your password.").max(1024),
  })
  .strict();

export const customerSignupInput = z
  .object({
    name: z.string().trim().min(1, "Enter your name.").max(160),
    email,
    phone: z
      .string()
      .trim()
      .min(7, "Enter your phone number.")
      .max(30)
      .refine(
        (value) =>
          /^\+?[0-9 ()-]{7,30}$/.test(value) &&
          /^[0-9]{7,15}$/.test(value.replace(/[^0-9]/g, "")),
        "Enter a valid phone number.",
      ),
    password: z
      .string()
      .min(12, "Use at least 12 characters for your password.")
      .refine(
        (value) => new TextEncoder().encode(value).length <= 72,
        "Keep your password within 72 bytes.",
      ),
    confirmPassword: z.string(),
  })
  .strict()
  .refine((input) => input.password === input.confirmPassword, {
    message: "Your passwords do not match.",
    path: ["confirmPassword"],
  });
