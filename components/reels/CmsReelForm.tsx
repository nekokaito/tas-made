"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cmsApi } from "@/lib/cms/client";
import { normalizeReelUrl } from "@/lib/reel-url";
import type { Reel, ReelProduct } from "@/types/reel";
import InstagramReelEmbed from "./InstagramReelEmbed";

interface CmsReelFormProps {
  reel: Reel | null;
  products: ReelProduct[];
  onSaved: () => void;
}

export default function CmsReelForm({
  reel,
  products,
  onSaved,
}: CmsReelFormProps) {
  const client = useQueryClient();
  const [url, setUrl] = useState(reel?.instagram_url ?? "");
  const [preview, setPreview] = useState<string | null>(null);
  const [validation, setValidation] = useState("");
  const save = useMutation({
    mutationFn: (values: FormData) =>
      cmsApi(reel ? `reels/${reel.id}` : "reels", {
        method: reel ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instagram_url: url,
          product_id: values.get("product_id") || null,
          display_order: Number(values.get("display_order")),
          is_published: values.has("is_published"),
        }),
      }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["cms", "reels"] });
      onSaved();
    },
  });

  function validateUrl() {
    const normalized = normalizeReelUrl(url);
    setValidation(normalized ? "" : "Enter a valid Instagram Reel URL.");
    return normalized;
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (validateUrl()) save.mutate(new FormData(event.currentTarget));
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      <label className="block space-y-1 text-sm font-medium">
        <span>Instagram Reel URL</span>
        <Input
          type="url"
          autoComplete="off"
          required
          maxLength={2048}
          value={url}
          onChange={(event) => {
            setUrl(event.target.value);
            setPreview(null);
            setValidation("");
            save.reset();
          }}
          disabled={save.isPending}
        />
      </label>
      <Button
        type="button"
        variant="outline"
        onClick={() => setPreview(validateUrl())}
        disabled={save.isPending}
      >
        Preview reel
      </Button>
      {preview && (
        <div className="space-y-2">
          <div className="mx-auto flex h-[min(32rem,65svh)] justify-center">
            <InstagramReelEmbed key={preview} url={preview} />
          </div>
          <a
            href={preview}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm underline"
          >
            Watch on Instagram
          </a>
        </div>
      )}
      <label className="block space-y-1 text-sm font-medium">
        <span>Associated product (optional)</span>
        <select
          name="product_id"
          defaultValue={reel?.product_id ?? ""}
          disabled={save.isPending}
          className="h-10 w-full rounded-md border bg-white px-3"
        >
          <option value="">None</option>
          {products.map((product) => (
            <option key={product.id} value={product.id}>
              {product.name} ({product.product_code})
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1 text-sm font-medium">
        <span>Display order</span>
        <Input
          type="number"
          name="display_order"
          required
          min={0}
          max={2147483647}
          step={1}
          defaultValue={reel?.display_order ?? 0}
          disabled={save.isPending}
        />
        <span className="block font-normal text-muted-foreground">
          Lower numbers appear first.
        </span>
      </label>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          name="is_published"
          defaultChecked={reel?.is_published ?? false}
          disabled={save.isPending}
        />
        Published
      </label>
      {(validation || save.isError) && (
        <p role="alert" className="text-sm text-red-700">
          {validation || save.error?.message}
        </p>
      )}
      <Button type="submit" disabled={save.isPending}>
        {save.isPending ? "Saving…" : "Save reel"}
      </Button>
    </form>
  );
}
