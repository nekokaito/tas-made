import { z } from "zod";

export const customRequestInput = z
  .object({
    id: z.string().uuid(),
    title: z.string().trim().min(1).max(100),
    description: z.string().trim().min(10).max(2000),
    referenceProductId: z.string().uuid().nullable(),
  })
  .strict();

export const customRequestDecision = z
  .object({
    id: z.string().uuid(),
    status: z.enum(["accepted", "declined"]),
  })
  .strict();
