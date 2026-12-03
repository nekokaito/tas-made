import { notFound } from "next/navigation";
import { CmsModule } from "@/components/cms/module";
import CmsReelsManager from "@/components/reels/CmsReelsManager";
import { labels } from "@/lib/cms/client";

interface CmsSectionProps {
  params: Promise<{ section: string }>;
}

export default async function CmsSection({ params }: CmsSectionProps) {
  const { section } = await params;
  if (section === "reels") return <CmsReelsManager />;
  if (!Object.hasOwn(labels, section)) notFound();
  return <CmsModule key={section} section={section} />;
}
