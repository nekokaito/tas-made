import type { Metadata } from "next";
import "./globals.css";
import {
  Geist,
  Geist_Mono,
  Cabin_Sketch,
  Shantell_Sans,
} from "next/font/google";
import localFont from "next/font/local";
import { Providers } from "@/context/providers";
import StorefrontExtras from "@/components/share/storefront-extras";
import { readCatalog } from "@/lib/cms/catalog";

const loubag = localFont({
  src: [
    { path: "./fonts/Loubag-Thin.ttf", weight: "100", style: "normal" },
    { path: "./fonts/Loubag-UltraLight.ttf", weight: "200", style: "normal" },
    { path: "./fonts/Loubag-Light.ttf", weight: "300", style: "normal" },
    { path: "./fonts/Loubag-Regular.ttf", weight: "400", style: "normal" },
    { path: "./fonts/Loubag-Medium.ttf", weight: "500", style: "normal" },
    { path: "./fonts/Loubag-SemiBold.ttf", weight: "600", style: "normal" },
    { path: "./fonts/Loubag-Bold.ttf", weight: "700", style: "normal" },
    { path: "./fonts/Loubag-ExtraBold.ttf", weight: "800", style: "normal" },
    { path: "./fonts/Loubag-Black.ttf", weight: "900", style: "normal" },
  ],
  variable: "--font-loubag",
  display: "swap",
});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const cabinSketch = Cabin_Sketch({
  subsets: ["latin"],
  variable: "--font-cabin-sketch",
  weight: ["400", "700"],
});

const shantellSans = Shantell_Sans({
  subsets: ["latin"],
  variable: "--font-shantell-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Tas Made",
  description: "High-quality & heartfelt\nMade to last, stitched with care",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const catalog = await readCatalog();
  return (
    <html lang="en">
      <body
        className={`${loubag.variable} ${geistSans.variable} ${geistMono.variable} ${cabinSketch.variable} ${shantellSans.variable} antialiased`}
      >
        <Providers initialCatalog={catalog}>
          {children}
          <StorefrontExtras />
        </Providers>
      </body>
    </html>
  );
}
