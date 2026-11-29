"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Camera, LoaderCircle, Upload, UserRound } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { authRequest } from "@/lib/auth/client";
import { customerPhotoUrl } from "@/lib/auth/avatar";

export default function CustomerPhoto({
  imageUrl,
  name,
}: {
  imageUrl: string | null;
  name: string;
}) {
  const router = useRouter();
  const cache = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [validationError, setValidationError] = useState("");
  const [savedImage, setSavedImage] = useState(imageUrl);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  const mutation = useMutation({
    mutationFn: (image: File) => {
      const data = new FormData();
      data.set("image", image);
      return authRequest<{ imageUrl: string }>("photo", {
        method: "POST",
        body: data,
      });
    },
    onSuccess: (data) => {
      setSavedImage(data.imageUrl);
      setFile(null);
      setPreview("");
      if (input.current) input.current.value = "";
      void cache.invalidateQueries({ queryKey: ["customer", "session"] });
      router.refresh();
    },
  });
  const image = preview || savedImage;
  return (
    <form
      className="mb-7 border-b border-[#eee3eb] pb-7"
      onSubmit={(event) => {
        event.preventDefault();
        if (file && !mutation.isPending) mutation.mutate(file);
      }}
    >
      <fieldset
        disabled={mutation.isPending}
        className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:gap-6"
      >
        <label className="relative block w-fit cursor-pointer rounded-full focus-within:ring-2 focus-within:ring-[#945d83] focus-within:ring-offset-4">
          <span className="flex size-24 items-center justify-center overflow-hidden rounded-full border border-[#dfc9d7] bg-[#f3e6ef]">
            {image ? (
              <Image
                src={preview || customerPhotoUrl(image, 192)}
                alt={`${name}'s profile photo`}
                width={96}
                height={96}
                unoptimized
                className="size-24 object-cover"
              />
            ) : (
              <UserRound size={34} aria-hidden="true" />
            )}
          </span>
          <span className="absolute bottom-0 right-0 rounded-full border-2 border-white bg-[#945d83] p-2 text-white">
            <Camera size={14} aria-hidden="true" />
          </span>
          <span className="sr-only">Choose a profile photo</span>
          <input
            ref={input}
            type="file"
            name="image"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            aria-describedby="photo-hint"
            onChange={(event) => {
              const next = event.target.files?.[0];
              if (!next) return;
              mutation.reset();
              setValidationError("");
              if (
                !["image/jpeg", "image/png", "image/webp"].includes(
                  next.type,
                ) ||
                next.size > 4 * 1024 * 1024
              ) {
                setValidationError(
                  "Choose a JPEG, PNG or WebP image up to 4 MiB.",
                );
                setFile(null);
                setPreview("");
                event.target.value = "";
                return;
              }
              setFile(next);
              setPreview(URL.createObjectURL(next));
            }}
          />
        </label>
        <div className="min-w-0 flex-1">
          <h2 className="loubag-font text-xl">A little face to your name.</h2>
          <p id="photo-hint" className="mt-2 text-xs leading-6 text-[#95778c]">
            Tap your photo to choose an image. JPEG, PNG or WebP, up to 4 MiB.
          </p>
          <button
            type="submit"
            disabled={!file || mutation.isPending}
            className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#945d83] px-5 py-2 text-xs font-medium text-white hover:bg-[#794b6b] disabled:opacity-50"
          >
            {mutation.isPending ? (
              <LoaderCircle
                size={15}
                className="animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Upload size={15} aria-hidden="true" />
            )}
            {mutation.isPending ? "Uploading photo..." : "Save photo"}
          </button>
          {file && (
            <p className="mt-2 break-all text-xs text-[#95778c]">
              Selected: {file.name}
            </p>
          )}
        </div>
      </fieldset>
      {(validationError || mutation.error) && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {validationError || mutation.error?.message}
        </p>
      )}
      {mutation.isSuccess && (
        <p role="status" className="mt-3 text-sm text-[#6b7553]">
          Your profile photo has been updated.
        </p>
      )}
    </form>
  );
}
