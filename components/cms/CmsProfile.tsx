"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import CmsPageTitle from "@/components/cms/CmsPageTitle";
import CmsProfilePhoto from "@/components/cms/CmsProfilePhoto";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCmsProfile } from "@/hooks/useCmsProfile";
import { cmsApi } from "@/lib/cms/client";

export default function CmsProfile() {
  const { profile, updateProfile } = useCmsProfile();
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone ?? "");
  const changed =
    name.trim() !== profile.name || phone.trim() !== (profile.phone ?? "");
  const save = useMutation({
    mutationFn: (details: { name: string; phone: string }) =>
      cmsApi("profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(details),
      }),
    onSuccess: (_response, details) => {
      updateProfile(details);
      setName(details.name);
      setPhone(details.phone);
    },
  });

  return (
    <section className="max-w-3xl" aria-labelledby="cms-profile-heading">
      <CmsPageTitle section="profile" id="cms-profile-heading" />
      <div className="mt-6 space-y-4">
        <CmsProfilePhoto />
        <form
          className="rounded-xl border bg-white p-5 sm:p-6"
          aria-labelledby="cms-profile-details-heading"
          onSubmit={(event) => {
            event.preventDefault();
            if (changed && !save.isPending)
              save.mutate({ name: name.trim(), phone: phone.trim() });
          }}
        >
          <h2 id="cms-profile-details-heading" className="font-semibold">
            Account details
          </h2>
          <fieldset
            disabled={save.isPending}
            className="mt-4 grid gap-4 sm:grid-cols-2"
          >
            <label className="space-y-1.5 text-sm font-medium">
              <span>Name</span>
              <Input
                name="name"
                autoComplete="name"
                maxLength={160}
                required
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  save.reset();
                }}
              />
            </label>
            <label className="space-y-1.5 text-sm font-medium">
              <span>Phone</span>
              <Input
                name="phone"
                type="tel"
                autoComplete="tel"
                maxLength={30}
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value);
                  save.reset();
                }}
              />
            </label>
            <label className="min-w-0 space-y-1.5 text-sm font-medium sm:col-span-2">
              <span>Sign-in email</span>
              <Input
                type="email"
                value={profile.email}
                readOnly
                className="bg-[#f7f6f9] text-muted-foreground"
              />
            </label>
          </fieldset>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <div>
              {save.error && (
                <p role="alert" className="text-sm text-red-700">
                  {save.error.message}
                </p>
              )}
              {save.isSuccess && (
                <p role="status" className="text-sm text-green-800">
                  Account details saved.
                </p>
              )}
            </div>
            <Button
              type="submit"
              className="ml-auto min-h-11"
              disabled={!changed || !name.trim() || save.isPending}
            >
              {save.isPending ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
}
