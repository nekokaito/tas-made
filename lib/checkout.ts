import { z } from "zod";
import { customerEmail, customerPhone } from "@/lib/auth/schemas";

export const deliveryZones = {
  inside: { label: "Inside Dhaka", charge: 80 },
  outside: { label: "Outside Dhaka", charge: 130 },
} as const;

export type DeliveryZone = keyof typeof deliveryZones;

// Bangladesh National Portal: https://bangladesh.gov.bd/views/district-list
export const bangladeshDistricts = [
  "Bagerhat",
  "Bandarban",
  "Barguna",
  "Barishal",
  "Bhola",
  "Bogura",
  "Brahmanbaria",
  "Chandpur",
  "Chapainawabganj",
  "Chattogram",
  "Chuadanga",
  "Cox’s Bazar",
  "Cumilla",
  "Dhaka",
  "Dinajpur",
  "Faridpur",
  "Feni",
  "Gaibandha",
  "Gazipur",
  "Gopalganj",
  "Habiganj",
  "Jamalpur",
  "Jashore",
  "Jhalakathi",
  "Jhenaidah",
  "Joypurhat",
  "Khagrachhari",
  "Khulna",
  "Kishoreganj",
  "Kurigram",
  "Kushtia",
  "Lakshmipur",
  "Lalmonirhat",
  "Madaripur",
  "Magura",
  "Manikganj",
  "Meherpur",
  "Moulvibazar",
  "Munshiganj",
  "Mymensingh",
  "Naogaon",
  "Narail",
  "Narayanganj",
  "Narsingdi",
  "Natore",
  "Netrokona",
  "Nilphamari",
  "Noakhali",
  "Pabna",
  "Panchagarh",
  "Patuakhali",
  "Pirojpur",
  "Rajbari",
  "Rajshahi",
  "Rangamati",
  "Rangpur",
  "Satkhira",
  "Shariatpur",
  "Sherpur",
  "Sirajganj",
  "Sunamganj",
  "Sylhet",
  "Tangail",
  "Thakurgaon",
] as const;

export const deliveryDetails = z
  .object({
    name: z.string().trim().min(1, "Enter your full name.").max(160),
    phone: customerPhone,
    email: customerEmail,
    address: z.string().trim().min(1, "Enter your delivery address.").max(500),
    zone: z.enum(["inside", "outside"]),
    district: z.string().optional(),
  })
  .superRefine(({ zone, district }, context) => {
    if (
      zone === "outside" &&
      !bangladeshDistricts.some((name) => name === district)
    ) {
      context.addIssue({
        code: "custom",
        path: ["district"],
        message: "Choose a district.",
      });
    }
  })
  .transform((data) => ({
    ...data,
    district: data.zone === "inside" ? undefined : data.district,
  }));

export function checkoutBill(subtotal: number, zone: DeliveryZone | null) {
  const delivery = zone ? deliveryZones[zone].charge : null;
  return { subtotal, delivery, total: subtotal + (delivery ?? 0) };
}
