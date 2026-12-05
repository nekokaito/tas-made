import { z } from "zod";

export const deliveryZoneNames = ["inside", "outside"] as const;
export type DeliveryZone = (typeof deliveryZoneNames)[number];
export type DeliveryRates = Record<DeliveryZone, number>;

export const deliveryZones: Record<DeliveryZone, string> = {
  inside: "Inside Dhaka",
  outside: "Outside Dhaka",
};

export const maxDeliveryRate = 99999999.99;
const deliveryRate = z.number().min(0).max(maxDeliveryRate).multipleOf(0.01);

export const deliveryRateSettings = z
  .object({
    inside: deliveryRate,
    outside: deliveryRate,
    version: z.number().int().positive().max(2147483647),
  })
  .strict();

export type DeliveryRateSettings = z.infer<typeof deliveryRateSettings>;
