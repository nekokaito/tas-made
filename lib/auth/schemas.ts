import { z } from "zod";

export const customerEmail = z
  .string()
  .trim()
  .email("Enter a valid email address.")
  .max(254)
  .toLowerCase();

export const customerPhone = z
  .string()
  .trim()
  .min(7, "Enter your phone number.")
  .max(30)
  .refine(
    (value) =>
      /^\+?[0-9 ()-]{7,30}$/.test(value) &&
      /^[0-9]{7,15}$/.test(value.replace(/[^0-9]/g, "")),
    "Enter a valid phone number.",
  );

export const customerLoginInput = z
  .object({
    email: customerEmail,
    password: z.string().min(1, "Enter your password.").max(1024),
  })
  .strict();

const passwordFields = {
  password: z
    .string()
    .min(6, "Use at least 6 characters for your password.")
    .refine(
      (value) => new TextEncoder().encode(value).length <= 72,
      "Keep your password within 72 bytes.",
    ),
  confirmPassword: z.string(),
};
const passwordMatch = {
  message: "Your passwords do not match.",
  path: ["confirmPassword"],
};

export const customerSignupInput = z
  .object({
    name: z.string().trim().min(1, "Enter your name.").max(160),
    email: customerEmail,
    phone: customerPhone,
    ...passwordFields,
  })
  .strict()
  .refine((input) => input.password === input.confirmPassword, passwordMatch);

export const customerResetPasswordInput = z
  .object({ email: customerEmail, ...passwordFields })
  .strict()
  .refine((input) => input.password === input.confirmPassword, passwordMatch);

export const customerOtpEmailInput = z
  .object({ email: customerEmail })
  .strict();
export const customerOtpInput = customerOtpEmailInput.extend({
  token: z.string().regex(/^[0-9]{6}$/, "Enter the six-digit code."),
});
