import { z } from "zod";
import { moderatedText } from "@/lib/moderated-text";
import { customerEmail, customerPhone } from "@/lib/auth/schemas";
import {
  deliveryZoneNames,
  type DeliveryRates,
  type DeliveryZone,
} from "@/lib/delivery-rates";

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
    name: moderatedText(
      z.string().trim().min(1, "Enter your full name.").max(160),
      "recipient name",
    ),
    phone: customerPhone,
    email: customerEmail,
    streetAddress: moderatedText(
      z.string().trim().min(1, "Enter your street address.").max(500),
      "street address",
    ),
    city: moderatedText(
      z
        .string()
        .trim()
        .min(1, "Enter your city.")
        .max(100)
        .regex(/^[^\r\n]+$/, "Enter your city on one line."),
      "city",
    ),
    zipCode: z
      .string()
      .trim()
      .regex(/^[0-9০-৯]{4}$/, "Enter a 4-digit ZIP code."),
    zone: z.enum(deliveryZoneNames),
    district: z.string().optional(),
  })
  .superRefine((delivery, context) => {
    const { zone, district } = delivery;
    if (formatDeliveryAddress(delivery).length > 500) {
      context.addIssue({
        code: "custom",
        path: ["streetAddress"],
        message: "Shorten your street address so the full address fits.",
      });
    }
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

export function formatDeliveryAddress({
  streetAddress,
  city,
  zipCode,
}: Pick<
  z.output<typeof deliveryDetails>,
  "streetAddress" | "city" | "zipCode"
>) {
  return `${streetAddress}\n${city} – ${zipCode}`;
}

export function checkoutBill(
  subtotal: number,
  zone: DeliveryZone | null,
  deliveryRates: DeliveryRates,
) {
  const delivery = zone ? deliveryRates[zone] : null;
  const total = Math.round((subtotal + (delivery ?? 0)) * 100) / 100;
  return { subtotal, delivery, total };
}
