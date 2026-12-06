"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authRequest } from "@/lib/auth/client";

export default function NotificationEmailSettings({
  customerId,
}: {
  customerId: string;
}) {
  const cache = useQueryClient();
  const queryKey = ["customer", "notification-email", customerId];
  const settings = useQuery({
    queryKey,
    queryFn: ({ signal }) =>
      authRequest<{ enabled: boolean }>("notification-email", { signal }),
  });
  const save = useMutation({
    mutationFn: (enabled: boolean) =>
      authRequest<{ enabled: boolean }>("notification-email", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId, enabled }),
      }),
    onSuccess: (saved) => cache.setQueryData(queryKey, saved),
  });

  return (
    <section
      aria-labelledby="notification-settings"
      className="mt-5 rounded-3xl border border-[#e8dce5] bg-white/80 p-6"
    >
      <h2 id="notification-settings" className="loubag-font text-2xl">
        Notification settings
      </h2>
      <div className="mt-3 flex items-center justify-between gap-4">
        <label htmlFor="notification-email">Email notifications</label>
        <input
          type="checkbox"
          role="switch"
          id="notification-email"
          aria-describedby="notification-email-help"
          className="size-5 accent-[#64364f]"
          checked={settings.data?.enabled ?? false}
          disabled={!settings.data || save.isPending}
          onChange={(event) => save.mutate(event.currentTarget.checked)}
        />
      </div>
      <p id="notification-email-help" className="mt-2 text-sm">
        Receive order, payment, and other notification updates at your account
        email.
      </p>
      {settings.isPending && (
        <p role="status" className="mt-2 text-sm">
          Loading email settings…
        </p>
      )}
      {save.isPending && (
        <p role="status" className="mt-2 text-sm">
          Saving email settings…
        </p>
      )}
      {settings.isError && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {settings.error.message}{" "}
          <button
            type="button"
            className="underline"
            onClick={() => void settings.refetch()}
          >
            Try again
          </button>
        </p>
      )}
      {save.isError && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {save.error.message}
        </p>
      )}
    </section>
  );
}
