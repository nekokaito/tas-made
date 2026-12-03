import { notFound } from "next/navigation";
import { CmsModule } from "@/components/cms/module";
import CmsReelsManager from "@/components/reels/CmsReelsManager";
import { labels } from "@/lib/cms/client";

interface CmsSectionProps {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ orderNumber?: string | string[] }>;
}

export default async function CmsSection({
  params,
  searchParams,
}: CmsSectionProps) {
  const { section } = await params;
  if (section === "reels") return <CmsReelsManager />;
  if (!Object.hasOwn(labels, section)) notFound();
  const orderNumber =
    section === "orders" ? (await searchParams).orderNumber : undefined;
  const orderSearch = typeof orderNumber === "string" ? orderNumber.trim() : "";
  return (
    <CmsModule
      key={section + ":" + orderSearch}
      section={section}
      orderSearch={orderSearch}
    />
  );
}
