"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cmsApi } from "@/lib/cms/client";

const inputStyle =
  "mt-2 h-12 rounded-md border-[#c6b8b6] bg-[#fffdf9] px-3.5 text-base focus-visible:ring-[#813e58]";

export default function CmsLoginForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      className="mt-6 border-t border-[#d7cac5] pt-6 md:mt-8 md:pt-8"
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
          router.replace("/cms/dashboard");
          router.refresh();
        } catch (error) {
          setError((error as Error).message);
          setBusy(false);
        }
      }}
    >
      <fieldset disabled={busy} className="space-y-5">
        <label className="block text-sm font-semibold">
          Email address
          <Input
            className={inputStyle}
            name="email"
            type="email"
            required
            autoComplete="username"
            maxLength={254}
          />
        </label>
        <label className="block text-sm font-semibold">
          Password
          <Input
            className={inputStyle}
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
        <Button
          type="submit"
          className="mt-2 h-12 w-full rounded-md bg-[#6c2844] text-base font-semibold hover:bg-[#532036] focus-visible:ring-[#813e58]"
          disabled={busy}
        >
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </fieldset>
    </form>
  );
}
