"use client";

import type { FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import CmsPageTitle from "@/components/cms/CmsPageTitle";
import CmsNotificationEmailSettings from "@/components/cms/CmsNotificationEmailSettings";
import SiteLoader from "@/components/shared/site-loader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError, cmsApi } from "@/lib/cms/client";
import {
  deliveryZoneNames,
  deliveryZones,
  maxDeliveryRate,
  type DeliveryRateSettings,
} from "@/lib/delivery-rates";

const queryKey = ["cms", "additional", "delivery-rates"] as const;

export default function CmsAdditional() {
  const cache = useQueryClient();
  const rates = useQuery({
    queryKey,
    queryFn: ({ signal }) =>
      cmsApi<DeliveryRateSettings>("additional", { signal }),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const settings = rates.data;
  const save = useMutation({
    mutationFn: (settings: DeliveryRateSettings) =>
      cmsApi<DeliveryRateSettings>("additional", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      }),
    onSuccess: (saved) => {
      cache.setQueryData(queryKey, saved);
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settings || save.isPending || rates.isFetching) return;
    const values = new FormData(event.currentTarget);
    save.mutate({
      inside: Number(values.get("inside") || NaN),
      outside: Number(values.get("outside") || NaN),
      version: settings.version,
    });
  }

  return (
    <section className="max-w-3xl" aria-labelledby="cms-additional-heading">
      <CmsPageTitle section="additional" id="cms-additional-heading" />
      {rates.isPending && (
        <SiteLoader label="Loading delivery charges…" inline />
      )}
      {rates.error && (
        <div className="mt-6 space-y-3">
          <p role="alert" className="text-sm text-red-700">
            {rates.error.message}
          </p>
          <Button variant="outline" onClick={() => void rates.refetch()}>
            Try again
          </Button>
        </div>
      )}
      {settings && (
        <form
          className="mt-6 rounded-xl border bg-white p-5 sm:p-6"
          aria-labelledby="delivery-charges-heading"
          onSubmit={submit}
        >
          <h2 id="delivery-charges-heading" className="font-semibold">
            Delivery charges (BDT)
          </h2>
          <fieldset
            key={settings.version}
            disabled={save.isPending || rates.isFetching}
            className="mt-4 grid gap-4 sm:grid-cols-2"
          >
            {deliveryZoneNames.map((zone) => (
              <label key={zone} className="space-y-1.5 text-sm font-medium">
                <span>{deliveryZones[zone]}</span>
                <Input
                  name={zone}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={maxDeliveryRate}
                  step="0.01"
                  defaultValue={settings[zone]}
                  required
                  onChange={() => save.reset()}
                />
              </label>
            ))}
          </fieldset>
          <div className="mt-5 flex flex-wrap items-center gap-3 border-t pt-4">
            {save.error && (
              <p role="alert" className="text-sm text-red-700">
                {save.error.message}
              </p>
            )}
            {save.error instanceof ApiError && save.error.status === 409 && (
              <Button
                type="button"
                variant="outline"
                disabled={rates.isFetching}
                onClick={async () => {
                  const result = await rates.refetch();
                  if (result.isSuccess) save.reset();
                }}
              >
                Reload saved charges
              </Button>
            )}
            {save.isSuccess && (
              <p role="status" className="text-sm text-green-800">
                Delivery charges saved.
              </p>
            )}
            <Button
              type="submit"
              className="ml-auto min-h-11"
              disabled={save.isPending || rates.isFetching}
            >
              {save.isPending ? "Saving…" : "Save delivery charges"}
            </Button>
          </div>
        </form>
      )}
      <CmsNotificationEmailSettings />
    </section>
  );
}
