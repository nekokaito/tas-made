"use client";

import { useRef, useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, MessageSquareHeart, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authRequest } from "@/lib/auth/client";
import styles from "./complaint-form.module.css";

export default function ComplaintForm() {
  const [message, setMessage] = useState("");
  const submission = useRef<{ id: string; message: string } | null>(null);
  const send = useMutation({
    mutationFn: (input: { id: string; message: string }) =>
      authRequest("complaints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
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
    <main className={styles.page} aria-labelledby="complaint-title">
      <div className={styles.card}>
        <div className={styles.heading}>
          <div className={styles.badge} aria-hidden="true">
            <MessageSquareHeart size={30} strokeWidth={1.5} />
          </div>
          <h1 id="complaint-title" className="loubag-font">
            Send a complaint
          </h1>
          <p id="complaint-help">
            The store team can see your name and profile picture if you’re
            signed in. Guest complaints are anonymous.
          </p>
        </div>
        <form onSubmit={submit} className={styles.form}>
          <label htmlFor="complaint-message" className="font-semibold">
            What happened?
          </label>
          <textarea
            id="complaint-message"
            aria-describedby="complaint-help complaint-limit"
            className={styles.message}
            placeholder="Tell us what happened…"
            value={message}
            onChange={(event) => {
              setMessage(event.target.value);
              if (send.isSuccess || send.isError) send.reset();
            }}
            rows={6}
            required
            minLength={10}
            maxLength={2000}
            disabled={send.isPending}
          />
          <p id="complaint-limit" className={styles.counter}>
            <span>10–2,000 characters</span>
            <span aria-hidden="true">{message.length} / 2,000</span>
          </p>
          {send.isError && (
            <p role="alert" className="text-sm text-red-700">
              {send.error.message}
            </p>
          )}
          {send.isSuccess && (
            <p
              role="status"
              className="flex items-center gap-2 text-sm text-green-800"
            >
              <CheckCircle2 size={17} aria-hidden="true" />
              Your complaint was sent to the store team.
            </p>
          )}
          <Button
            type="submit"
            className={styles.submit}
            disabled={send.isPending || message.trim().length < 10}
          >
            <Send aria-hidden="true" />
            {send.isPending ? "Sending…" : "Send complaint"}
          </Button>
        </form>
      </div>
    </main>
  );
}
