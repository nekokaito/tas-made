"use client";

import type { FormEvent } from "react";
import { useContext } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CmsAdminId } from "@/hooks/useCmsNotifications";
import { cmsApi, display } from "@/lib/cms/client";
import type { CmsNotificationEmailSettings as EmailSettings } from "@/lib/cms/notification-email";

export default function CmsNotificationEmailSettings() {
  const adminId = useContext(CmsAdminId);
  const cache = useQueryClient();
  const queryKey = ["cms", "additional", "notification-email", adminId];
  const settings = useQuery({
    queryKey,
    queryFn: ({ signal }) =>
      cmsApi<EmailSettings>("notification-email", { signal }),
    refetchOnWindowFocus: false,
  });
  const save = useMutation({
    mutationFn: (email: string | null) =>
      cmsApi<EmailSettings>("notification-email", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId, email }),
      }),
    onSuccess: (saved) => cache.setQueryData(queryKey, saved),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isPending) return;
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    save.mutate(email || null);
  }

  const current = settings.data;
  return (
    <section
      className="mt-6 rounded-xl border bg-white p-5 sm:p-6"
      aria-labelledby="notification-email-heading"
    >
      <h2 id="notification-email-heading" className="font-semibold">
        CMS notification email
      </h2>
      <p
        id="notification-email-help"
        className="mt-1 text-sm text-muted-foreground"
      >
        Forward new CMS notifications to this address. Leave it blank to turn
        emails off.
      </p>
      {settings.isPending && (
        <p role="status" className="mt-4 text-sm">
          Loading email settings…
        </p>
      )}
      {settings.isError && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-red-700">
            {settings.error.message}
          </p>
          <Button variant="outline" onClick={() => void settings.refetch()}>
            Try again
          </Button>
        </div>
      )}
      {current && (
        <form onSubmit={submit} className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="notification-email" className="text-sm font-medium">
              Email address
            </label>
            <Input
              id="notification-email"
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              key={current.email}
              defaultValue={current.email ?? ""}
              disabled={save.isPending}
              aria-describedby="notification-email-help"
              onChange={() => save.reset()}
            />
          </div>
          {!current.configured && (
            <p className="text-sm text-amber-800">
              Email delivery needs server setup. New alerts will queue after you
              save an address.
            </p>
          )}
          {current.email && (
            <div className="space-y-1 text-sm text-muted-foreground">
              <p>
                {current.pending} queued · {current.failed} failed
              </p>
              {current.lastSentAt && (
                <p>
                  Last accepted by email provider:{" "}
                  {display(current.lastSentAt, "created_at")}
                </p>
              )}
              {current.lastError && <p>{current.lastError}</p>}
            </div>
          )}
          {save.error && (
            <p role="alert" className="text-sm text-red-700">
              {save.error.message}
            </p>
          )}
          {save.isSuccess && (
            <p role="status" className="text-sm text-green-800">
              {current.email
                ? "Notification email address saved."
                : "Notification emails turned off."}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-end gap-3 border-t pt-4">
            {current.email && (
              <Button
                type="button"
                variant="outline"
                disabled={settings.isFetching || save.isPending}
                onClick={() => void settings.refetch()}
              >
                Refresh status
              </Button>
            )}
            <Button
              type="submit"
              disabled={save.isPending || settings.isFetching}
              className="min-h-11"
            >
              {save.isPending ? "Saving…" : "Save notification email"}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
