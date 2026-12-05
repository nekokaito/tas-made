import Link from "next/link";
import { ArrowRight, ChevronDown, Lightbulb, ListChecks } from "lucide-react";
import CmsPageTitle from "@/components/cms/CmsPageTitle";
import CmsGuideSearch from "@/components/cms/CmsGuideSearch";
import { labels } from "@/lib/cms/client";
import { cmsSectionIcons } from "@/lib/cms/section-icons";
import { guideTopics, otherCmsTools } from "./guide-data";

const topicStyle = "group rounded-xl border bg-white open:border-[#cfbddf]";
const summaryStyle =
  "flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-xl p-3.5 hover:bg-[#f7f6f9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6c4c85] sm:p-4 [&::-webkit-details-marker]:hidden";
const iconStyle =
  "grid size-10 shrink-0 place-items-center rounded-lg bg-[#eee8f4] text-[#6c4c85]";
const chevronStyle =
  "ml-auto size-4 shrink-0 text-[#6c4c85] group-open:rotate-180";

export default function CmsGuide() {
  return (
    <section className="max-w-3xl" aria-labelledby="cms-guide-heading">
      <CmsPageTitle id="cms-guide-heading" section="guide" />

      <CmsGuideSearch>
        <div className="mt-6 space-y-2.5">
          {guideTopics.map((topic) => {
            const Icon = cmsSectionIcons[topic.section];
            return (
              <details
                key={topic.section}
                name="cms-guide-topics"
                className={topicStyle}
              >
                <summary className={summaryStyle}>
                  <span className={iconStyle}>
                    <Icon aria-hidden="true" className="size-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold">{topic.title}</span>
                    <span className="mt-0.5 block text-sm leading-5 text-muted-foreground">
                      {topic.summary}
                    </span>
                  </span>
                  <ChevronDown aria-hidden="true" className={chevronStyle} />
                </summary>
                <div className="mx-4 border-t pb-4 pt-4 sm:mx-5 sm:pb-5">
                  <ol className="ml-5 list-decimal space-y-3 text-sm leading-6 marker:font-semibold marker:text-[#6c4c85]">
                    {topic.steps.map(({ action, description }) => (
                      <li key={action} className="pl-1">
                        <strong className="block font-semibold">
                          {action}
                        </strong>
                        <span className="text-muted-foreground">
                          {description}
                        </span>
                      </li>
                    ))}
                  </ol>
                  <div className="mt-4 flex items-start gap-2.5 rounded-lg bg-[#f5eff9] p-3 text-sm leading-6 text-[#49345a]">
                    <Lightbulb
                      aria-hidden="true"
                      className="mt-0.5 size-5 shrink-0"
                    />
                    <p>
                      <strong className="font-semibold">Example.</strong>{" "}
                      {topic.example}
                    </p>
                  </div>
                  <Link
                    href={`/cms/${topic.section}`}
                    className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-md px-2 text-sm font-semibold text-[#604075] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6c4c85]"
                  >
                    Open {labels[topic.section]}
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </Link>
                </div>
              </details>
            );
          })}

          <details name="cms-guide-topics" className={topicStyle}>
            <summary className={summaryStyle}>
              <span className={iconStyle}>
                <ListChecks aria-hidden="true" className="size-5" />
              </span>
              <span className="font-semibold">Other CMS tools</span>
              <ChevronDown aria-hidden="true" className={chevronStyle} />
            </summary>
            <ul className="mx-4 space-y-3 border-t py-4 text-sm leading-6 sm:mx-5">
              {otherCmsTools.map(({ section, description }) => (
                <li key={section}>
                  <Link
                    href={`/cms/${section}`}
                    className="font-semibold text-[#604075] underline underline-offset-2"
                  >
                    {labels[section]}
                  </Link>
                  <p className="text-muted-foreground">{description}</p>
                </li>
              ))}
            </ul>
          </details>
        </div>
      </CmsGuideSearch>
    </section>
  );
}
