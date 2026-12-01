import { useState } from "react";
import type { CustomOrder } from "@/lib/custom-orders";
const MAX_PHOTO_SIZE = 4 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

export function useCustomOrderDraft(
  saving: boolean,
  setError: (message: string) => void,
  createOrder: (form: FormData) => Promise<CustomOrder>,
  onCreated: (order: CustomOrder) => void,
) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [referenceProductId, setReferenceProductId] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [submissionId, setSubmissionId] = useState<string | null>(null);
  async function submitOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (!photo) {
      setError("Add a reference picture before sending your request.");
      return;
    }
    setError("");
    const id = submissionId ?? crypto.randomUUID();
    setSubmissionId(id);
    const form = new FormData();
    form.set(
      "data",
      JSON.stringify({
        id,
        title,
        description,
        referenceProductId: referenceProductId || null,
      }),
    );
    form.set("image", photo);
    try {
      const order = await createOrder(form);
      onCreated(order);
      setTitle("");
      setDescription("");
      setReferenceProductId("");
      setPhoto(null);
      setSubmissionId(null);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Your request could not be submitted. Please retry.",
      );
    }
  }
  function choosePhoto(file: File | undefined) {
    if (!file) {
      setPhoto(null);
      return;
    }
    if (
      !ALLOWED_PHOTO_TYPES.includes(file.type) ||
      file.size > MAX_PHOTO_SIZE
    ) {
      setError("Choose a JPG, PNG, or WebP image smaller than 4 MiB.");
      setPhoto(null);
      return;
    }
    setError("");
    setPhoto(file);
  }
  return {
    title,
    setTitle,
    description,
    setDescription,
    referenceProductId,
    setReferenceProductId,
    photo,
    choosePhoto,
    setSubmissionId,
    submitOrder,
  };
}
