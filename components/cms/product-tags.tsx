"use client";

import { useId, useRef } from "react";
import { X } from "lucide-react";
import { commitProductTags } from "@/lib/cms/product-tags";

export function ProductTags({
  tags,
  input,
  error,
  onChange,
}: {
  tags: string[];
  input: string;
  error: string;
  onChange: (tags: string[], input: string, error?: string) => void;
}) {
  const id = useId();
  const composing = useRef(false);
  const commit = (value: string) => {
    const result = commitProductTags(tags, value);
    onChange(result.tags, result.input, result.error);
  };
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-sm font-medium">
        Tags
      </label>
      <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-white p-2 focus-within:ring-2 focus-within:ring-ring">
        {tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex max-w-full items-center gap-1 rounded-full bg-muted py-1 pl-3 pr-1 text-sm"
          >
            <span className="break-all">{tag}</span>
            <button
              type="button"
              aria-label={`Remove tag ${tag}`}
              className="rounded-full p-1 hover:bg-border focus-visible:outline-2"
              onClick={() =>
                onChange(
                  tags.filter((value) => value !== tag),
                  input,
                )
              }
            >
              <X size={14} aria-hidden="true" />
            </button>
          </span>
        ))}
        <input
          id={id}
          name="tag_input"
          value={input}
          placeholder="Type a tag, then press Space"
          className="min-w-28 flex-1 bg-transparent px-1 py-1 text-sm outline-none"
          aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
          aria-invalid={!!error}
          onCompositionStart={() => {
            composing.current = true;
          }}
          onCompositionEnd={(event) => {
            composing.current = false;
            if (/[\s,]/.test(event.currentTarget.value))
              commit(event.currentTarget.value);
          }}
          onChange={(event) => {
            const value = event.target.value;
            if (!composing.current && /[\s,]/.test(value)) commit(value);
            else onChange(tags, value);
          }}
          onKeyDown={(event) => {
            if (composing.current || event.nativeEvent.isComposing) return;
            if ([" ", "Enter", ","].includes(event.key)) {
              event.preventDefault();
              commit(input);
            }
          }}
        />
        <input type="hidden" name="tags" value={tags.join(",")} />
      </div>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        Press Space, Enter or comma to add. Use × to remove.
      </p>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
