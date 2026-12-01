import Link from "next/link";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import CmsLoginForm from "@/components/cms/CmsLoginForm";

export default function CmsLoginPanel() {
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
        <CmsLoginForm />
        <Link href="/" className="back-button mt-6">
          <ArrowLeft aria-hidden="true" /> Back to storefront
        </Link>
      </div>
    </main>
  );
}
