import { labels } from "@/lib/cms/client";
import { cmsSectionIcons } from "@/lib/cms/section-icons";

interface CmsPageTitleProps {
  section: string;
  id?: string;
}

export default function CmsPageTitle({ section, id }: CmsPageTitleProps) {
  const Icon = cmsSectionIcons[section];

  return (
    <h1
      id={id}
      className="flex items-center gap-2.5 text-2xl font-semibold tracking-tight sm:text-3xl"
    >
      <Icon aria-hidden="true" className="size-[1em] shrink-0" />
      <span>{labels[section]}</span>
    </h1>
  );
}
