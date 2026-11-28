import { notFound } from "next/navigation";
import { CmsModule } from "@/components/cms/module";
import { labels } from "@/components/cms/client";

export default async function CmsSection({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (!Object.hasOwn(labels, section)) notFound();
  return <CmsModule key={section} section={section} />;
}
