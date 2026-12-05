"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { LoaderCircle, Upload } from "lucide-react";
import CmsAdminAvatar from "@/components/cms/CmsAdminAvatar";
import { Button } from "@/components/ui/button";
import { useCmsProfile } from "@/hooks/useCmsProfile";
import { cmsApi } from "@/lib/cms/client";

export default function CmsProfilePhoto() {
  const { profile, updateProfile } = useCmsProfile();
  const input = useRef<HTMLInputElement>(null);
  const [selection, setSelection] = useState<{
    file: File;
    url: string;
  } | null>(null);
  const [validation, setValidation] = useState("");

  useEffect(() => {
    return () => {
      if (selection) URL.revokeObjectURL(selection.url);
    };
  }, [selection]);

  const upload = useMutation({
    mutationFn: (file: File) => {
      const data = new FormData();
      data.set("image", file);
      return cmsApi<{ imageUrl: string }>("profile/photo", {
        method: "POST",
        body: data,
      });
    },
    onSuccess: ({ imageUrl }) => {
      updateProfile({ image_url: imageUrl });
      setSelection(null);
    },
  });

  return (
    <form
      className="rounded-xl border bg-white p-5 sm:p-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (selection && !upload.isPending) upload.mutate(selection.file);
      }}
      aria-labelledby="cms-profile-photo-heading"
    >
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-5">
        <CmsAdminAvatar
          name={profile.name}
          imageUrl={selection?.url ?? profile.image_url}
          size="large"
        />
        <div className="min-w-0 flex-1">
          <h2 id="cms-profile-photo-heading" className="font-semibold">
            Profile photo
          </h2>
          <p
            id="cms-profile-photo-hint"
            className="mt-1 text-sm text-muted-foreground"
          >
            JPEG, PNG, or WebP up to 4 MiB.
          </p>
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              upload.reset();
              if (
                !["image/jpeg", "image/png", "image/webp"].includes(
                  file.type,
                ) ||
                file.size === 0 ||
                file.size > 4 * 1024 * 1024
              ) {
                setSelection(null);
                setValidation("Choose a JPEG, PNG, or WebP image up to 4 MiB.");
                return;
              }
              setValidation("");
              setSelection({ file, url: URL.createObjectURL(file) });
            }}
          />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={upload.isPending}
              aria-describedby="cms-profile-photo-hint"
              onClick={() => input.current?.click()}
            >
              <Upload aria-hidden="true" />
              {profile.image_url || selection ? "Change photo" : "Choose photo"}
            </Button>
            {selection && (
              <>
                <Button
                  type="submit"
                  className="min-h-11"
                  disabled={upload.isPending}
                >
                  {upload.isPending && (
                    <LoaderCircle aria-hidden="true" className="animate-spin" />
                  )}
                  {upload.isPending ? "Uploading…" : "Save photo"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-11"
                  disabled={upload.isPending}
                  onClick={() => {
                    upload.reset();
                    setSelection(null);
                  }}
                >
                  Discard photo
                </Button>
              </>
            )}
          </div>
          {selection && (
            <p className="mt-2 break-all text-xs text-muted-foreground">
              Selected: {selection.file.name}
            </p>
          )}
        </div>
      </div>
      {(validation || upload.error) && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {validation || upload.error?.message}
        </p>
      )}
      {upload.isSuccess && (
        <p role="status" className="mt-3 text-sm text-green-800">
          Profile photo saved.
        </p>
      )}
    </form>
  );
}
