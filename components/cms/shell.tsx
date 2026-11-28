"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cmsApi, labels } from "./client";

export function CmsShell({
  children,
  name,
}: {
  children: React.ReactNode;
  name: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const cache = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="min-h-screen bg-[#f7f6f9] text-[#292336] lg:grid lg:grid-cols-[230px_1fr]">
      <aside className="flex flex-col border-b bg-white p-6 lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto lg:border-b-0 lg:border-r">
        <Link href="/cms" className="text-2xl font-semibold tracking-tight">
          tas made<span className="text-[#a58ab9]">.</span>
        </Link>
        <span className="mt-1 text-xs tracking-widest text-muted-foreground">
          STORE MANAGEMENT
        </span>
        <nav
          aria-label="CMS"
          className="mt-6 flex gap-1 overflow-x-auto lg:flex-col"
        >
          {Object.entries(labels).map(([section, title]) => (
            <Link
              key={section}
              href={`/cms/${section}`}
              aria-current={pathname === `/cms/${section}` ? "page" : undefined}
              className={`shrink-0 rounded-lg px-3 py-2 text-sm ${pathname === `/cms/${section}` ? "bg-[#eee8f4] font-semibold text-[#6c4c85]" : "hover:bg-[#f7f6f9]"}`}
            >
              {title}
            </Link>
          ))}
        </nav>
        <div className="mt-6 space-y-2 pt-4 lg:mt-auto">
          <p className="truncate text-sm text-muted-foreground">{name}</p>
          <Button variant="outline" asChild className="w-full">
            <Link href="/" target="_blank" rel="noopener noreferrer">
              View storefront <ArrowUpRight />
            </Link>
          </Button>
          <Button
            variant="ghost"
            className="w-full"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                await cmsApi("session", { method: "DELETE" });
                cache.removeQueries({ queryKey: ["cms"] });
                router.replace("/cms/login");
                router.refresh();
              } catch (error) {
                setError((error as Error).message);
                setBusy(false);
              }
            }}
          >
            <LogOut />
            {busy ? "Signing out…" : "Sign out"}
          </Button>
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
        </div>
      </aside>
      <main className="min-w-0 p-4 sm:p-8 lg:p-10">{children}</main>
    </div>
  );
}
