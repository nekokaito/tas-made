import { notFound } from "next/navigation";
import { CmsModule } from "@/components/cms/module";
import CmsGuide from "@/components/cms/CmsGuide";
import CmsAdditional from "@/components/cms/CmsAdditional";
import CmsProfile from "@/components/cms/CmsProfile";
import CmsNotifications from "@/components/cms/CmsNotifications";
import CmsReelsManager from "@/components/reels/CmsReelsManager";
import { labels } from "@/lib/cms/client";
import { uuid } from "@/lib/cms/schemas";

interface CmsSectionProps {
  params: Promise<{ section: string }>;
  searchParams: Promise<{
    orderNumber?: string | string[];
    record?: string | string[];
  }>;
}

export default async function CmsSection({
  params,
  searchParams,
}: CmsSectionProps) {
  const { section } = await params;
  if (section === "guide") return <CmsGuide />;
  if (section === "additional") return <CmsAdditional />;
  if (section === "profile") return <CmsProfile />;
  if (section === "reels") return <CmsReelsManager />;
  if (section === "notifications") return <CmsNotifications />;
  if (!Object.hasOwn(labels, section)) notFound();
  const { orderNumber, record } = await searchParams;
  const orderSearch = typeof orderNumber === "string" ? orderNumber.trim() : "";
  const recordId = uuid.safeParse(record).data;
  return (
    <CmsModule
      key={`${section}:${orderSearch}:${recordId ?? ""}`}
      section={section}
      orderSearch={section === "orders" ? orderSearch : undefined}
      recordId={recordId}
    />
  );
}
