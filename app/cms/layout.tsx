import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Product CMS | Tas Made",
  robots: { index: false, follow: false },
};
export default function CmsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
