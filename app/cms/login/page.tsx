"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cmsApi } from "@/components/cms/client";

export default function CmsLogin() {
  const router = useRouter();
  const cache = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <main className="grid min-h-screen place-items-center bg-[#f5f3f8] px-4 py-12 text-[#292336]">
      <div className="w-full max-w-md rounded-2xl border bg-white p-8 shadow-sm">
        <div className="mb-6 flex size-12 items-center justify-center rounded-xl bg-[#eee8f4]">
          <LockKeyhole className="size-5" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#77608e]">
          Tas Made / CMS
        </p>
        <h1 className="mt-2 text-2xl font-semibold">
          Your store, behind the scenes.
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Sign in with your admin account to manage your store.
        </p>
        <form
          className="mt-6 space-y-4"
          onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            setBusy(true);
            setError("");
            try {
              await cmsApi("session", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  email: form.get("email"),
                  password: form.get("password"),
                }),
              });
              cache.removeQueries({ queryKey: ["cms"] });
              router.replace("/cms/dashboard");
              router.refresh();
            } catch (error) {
              setError((error as Error).message);
              setBusy(false);
            }
          }}
        >
          <fieldset disabled={busy} className="space-y-4">
            <label className="block space-y-2 text-sm font-medium">
              Email
              <Input
                name="email"
                type="email"
                required
                autoComplete="username"
                maxLength={254}
              />
            </label>
            <label className="block space-y-2 text-sm font-medium">
              Password
              <Input
                name="password"
                type="password"
                required
                autoComplete="current-password"
                maxLength={1024}
              />
            </label>
            {error && (
              <p role="alert" className="text-sm text-red-700">
                {error}
              </p>
            )}
            <Button className="w-full" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </Button>
          </fieldset>
        </form>
        <Link
          href="/"
          className="mt-6 inline-block text-sm text-muted-foreground underline underline-offset-4"
        >
          Back to storefront
        </Link>
      </div>
    </main>
  );
}
