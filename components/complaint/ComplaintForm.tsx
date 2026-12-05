"use client";

import { useRef, useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { authRequest } from "@/lib/auth/client";

interface ComplaintFormProps {
  customerId: string;
}

export default function ComplaintForm({ customerId }: ComplaintFormProps) {
  const [message, setMessage] = useState("");
  const submission = useRef<{ id: string; message: string } | null>(null);
  const send = useMutation({
    mutationFn: (input: { id: string; message: string }) =>
      authRequest("complaints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...input, customerId }),
      }),
    onSuccess: () => {
      submission.current = null;
      setMessage("");
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = message.trim();
    if (send.isPending || text.length < 10) return;
    if (submission.current?.message !== text) {
      submission.current = { id: crypto.randomUUID(), message: text };
    }
    send.mutate(submission.current);
  }

  return (
    <section className="mx-auto w-full max-w-xl px-4 py-12 sm:py-16">
      <div className="rounded-3xl border border-[#e6d5e7] bg-white p-5 text-[#292336] sm:p-8">
        <h1 className="text-2xl font-semibold">Send a complaint</h1>
        <p id="complaint-help" className="mt-2 text-sm text-muted-foreground">
          Tell us what went wrong. Include your order number if it helps.
        </p>
        <form onSubmit={submit} className="mt-6 space-y-3">
          <label
            htmlFor="complaint-message"
            className="block text-sm font-medium"
          >
            What happened?
          </label>
          <textarea
            id="complaint-message"
            aria-describedby="complaint-help"
            className="w-full resize-y rounded-xl border border-[#d7c7dc] p-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6c4c85]"
            value={message}
            onChange={(event) => {
              setMessage(event.target.value);
              if (send.isSuccess) send.reset();
            }}
            rows={6}
            required
            minLength={10}
            maxLength={2000}
            disabled={send.isPending}
          />
          {send.isError && (
            <p role="alert" className="text-sm text-red-700">
              {send.error.message}
            </p>
          )}
          {send.isSuccess && (
            <p role="status" className="text-sm text-green-800">
              Your complaint was sent to the store team.
            </p>
          )}
          <Button
            type="submit"
            disabled={send.isPending || message.trim().length < 10}
          >
            {send.isPending ? "Sending…" : "Send complaint"}
          </Button>
        </form>
      </div>
    </section>
  );
}
