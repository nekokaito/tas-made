import { z } from "zod";
import { moderatedText } from "@/lib/moderated-text";

export const customRequestInput = z
  .object({
    id: z.string().uuid(),
    title: moderatedText(z.string().trim().min(1).max(100), "request title"),
    description: moderatedText(
      z.string().trim().min(10).max(2000),
      "request description",
    ),
    referenceProductId: z.string().uuid().nullable(),
  })
  .strict();

export const customRequestDecision = z
  .object({
    id: z.string().uuid(),
    status: z.enum(["accepted", "declined"]),
  })
  .strict();
