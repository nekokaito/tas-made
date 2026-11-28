"use client";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function CmsErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f5f3f8] p-6">
      <div className="max-w-md space-y-4 rounded-2xl border bg-white p-8">
        <h1 className="text-xl font-semibold">The CMS could not load</h1>
        <p role="alert" className="text-sm text-muted-foreground">
          Please retry. If this is the first setup, check the Supabase
          configuration and apply the reviewed CMS migrations.
        </p>
        <div className="flex gap-2">
          <Button onClick={reset}>Try again</Button>
          <Button variant="outline" asChild>
            <Link href="/cms/login">Sign in</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
