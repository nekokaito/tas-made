"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { labels } from "@/lib/cms/client";
import { cmsSectionIcons } from "@/lib/cms/section-icons";
import { guideQuestions } from "./guide-data";
import { searchGuide } from "./guide-search";

interface CmsGuideSearchProps {
  children: ReactNode;
}

export default function CmsGuideSearch({ children }: CmsGuideSearchProps) {
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const searching = query.trim().length > 0;
  const results = searching ? searchGuide(query) : [];

  return (
    <>
      <div className="mt-5 rounded-xl border bg-white p-4 sm:p-5">
        <div role="search" aria-label="CMS guide">
          <label htmlFor="cms-guide-search" className="text-sm font-semibold">
            Search the guide
          </label>
          <div className="relative mt-2">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted-foreground"
            />
            <Input
              id="cms-guide-search"
              ref={input}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Ask what to do or where to go"
              autoComplete="off"
              maxLength={160}
              className="h-11 pl-9 pr-10 [&::-webkit-search-cancel-button]:hidden"
              aria-controls="cms-guide-search-results"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-md text-muted-foreground hover:text-[#604075] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6c4c85]"
                onClick={() => {
                  setQuery("");
                  input.current?.focus();
                }}
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            )}
          </div>
        </div>
        <div className="mt-4">
          <p
            id="cms-guide-questions"
            className="text-xs font-semibold text-muted-foreground"
          >
            Common questions
          </p>
          <ul
            aria-labelledby="cms-guide-questions"
            className="mt-2 flex flex-wrap gap-2"
          >
            {guideQuestions.map((question) => (
              <li key={question}>
                <button
                  type="button"
                  aria-pressed={query === question}
                  onClick={() => setQuery(question)}
                  className="min-h-9 rounded-full border border-[#e7dced] px-3 py-1.5 text-left text-xs leading-5 text-[#604075] hover:bg-[#f5eff9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6c4c85] aria-pressed:border-[#a385ba] aria-pressed:bg-[#eee8f4]"
                >
                  {question}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div id="cms-guide-search-results">
        <p
          role="status"
          className={
            searching && results.length
              ? "mt-5 text-sm text-muted-foreground"
              : "sr-only"
          }
        >
          {searching
            ? `${results.length} matching ${results.length === 1 ? "topic" : "topics"}`
            : ""}
        </p>
        {!searching && children}
        {searching && !results.length && (
          <div className="mt-4 rounded-xl border border-dashed p-4">
            <p className="text-sm font-semibold">No matching guide topics</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try a shorter search such as “stock,” “receipt,” or “bKash,” or
              pick a common question above.
            </p>
          </div>
        )}
        {searching && results.length > 0 && (
          <ul className="mt-2 space-y-2.5">
            {results.map(({ section, title, description, answer, steps }) => {
              const Icon = cmsSectionIcons[section];
              return (
                <li
                  key={section}
                  className="rounded-xl border bg-white p-4 sm:p-5"
                >
                  <h2 className="flex items-center gap-2 font-semibold">
                    <Icon
                      aria-hidden="true"
                      className="size-5 shrink-0 text-[#6c4c85]"
                    />
                    {title}
                  </h2>
                  {answer && (
                    <p className="mt-3 text-sm font-semibold">
                      {answer.action}
                    </p>
                  )}
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    {answer?.description ?? description}
                  </p>
                  <Link
                    href={`/cms/${section}`}
                    className="mt-1 inline-flex min-h-10 items-center gap-2 rounded-md text-sm font-semibold text-[#604075] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6c4c85]"
                  >
                    Open {labels[section]}{" "}
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </Link>
                  {steps.length > 0 && (
                    <details className="border-t text-sm">
                      <summary className="min-h-9 cursor-pointer py-2 text-[#604075]">
                        View all steps
                      </summary>
                      <ol className="ml-5 list-decimal space-y-2 pb-2 leading-6">
                        {steps.map((step) => (
                          <li key={step.action}>
                            <strong className="font-semibold">
                              {step.action}
                            </strong>{" "}
                            {step.description}
                          </li>
                        ))}
                      </ol>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
