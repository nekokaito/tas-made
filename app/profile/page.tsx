import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  Flower2,
  Heart,
  Mail,
  Phone,
  Package,
  ShoppingBag,
} from "lucide-react";
import { requireCustomer } from "@/lib/auth/customer";
import { AuthError } from "@/lib/auth/http";
import SignOut from "@/components/auth/sign-out";
import CustomerPhoto from "@/components/auth/customer-photo";

export const metadata: Metadata = {
  title: "Your account | Tas Made",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const session = await requireCustomer().catch((error: unknown) => {
    if (error instanceof AuthError && error.status === 401) redirect("/login");
    if (error instanceof AuthError) return { error: error.message };
    throw error;
  });
  if ("error" in session)
    return (
      <main className="mx-auto max-w-lg px-5 py-16 pb-32 text-[#61364e]">
        <h1 className="loubag-font text-3xl">Your account</h1>
        <p role="alert" className="my-6 leading-7">
          {session.error}
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <SignOut />
          <Link href="/login" className="back-button">
            <ArrowLeft aria-hidden="true" />
            Back to login
          </Link>
        </div>
      </main>
    );
  const { customer } = session;
  return (
    <main className="mx-auto max-w-4xl px-4 py-10 pb-32 text-[#61364e] sm:px-8 sm:py-16">
      <h1 className="loubag-font break-words text-3xl sm:text-5xl">
        Hello, {customer.name}.
      </h1>
      <p className="mt-4 text-sm leading-7 text-[#95778c]">
        A cozy home for you and your handmade favorites.
      </p>
      <section
        aria-label="Your profile"
        className="mt-8 rounded-[2rem] border border-[#e8dce5] bg-white/80 p-6 sm:p-9"
      >
        <CustomerPhoto imageUrl={customer.image_url} name={customer.name} />
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="min-w-0">
            <h2 className="loubag-font text-2xl">Your account</h2>
            <p className="mt-2 text-xs text-[#95778c]">
              Joined{" "}
              {new Intl.DateTimeFormat("en-BD", {
                dateStyle: "long",
                timeZone: "Asia/Dhaka",
              }).format(new Date(customer.created_at))}
            </p>
          </div>
          <SignOut />
        </div>
        <dl className="mt-7 grid gap-5 border-t border-[#eee3eb] pt-6 sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="mb-2 flex items-center gap-2 text-xs text-[#95778c]">
              <Mail size={15} aria-hidden="true" />
              Email
            </dt>
            <dd className="break-all text-sm">{customer.email}</dd>
          </div>
          <div>
            <dt className="mb-2 flex items-center gap-2 text-xs text-[#95778c]">
              <Phone size={15} aria-hidden="true" />
              Phone
            </dt>
            <dd className="text-sm">{customer.phone || "Not added"}</dd>
          </div>
        </dl>
      </section>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {[
          {
            href: "/products",
            icon: ShoppingBag,
            title: "Find something lovely",
            text: "Explore the handmade collection.",
          },
          {
            href: "/wishlist",
            icon: Heart,
            title: "Your favorites",
            text: "All the little things you love.",
          },
          {
            href: "/custom-order",
            icon: Flower2,
            title: "Your custom orders",
            text: "View your requests and respond to quotes.",
          },
          {
            href: "/orders",
            icon: Package,
            title: "My orders",
            text: "View your orders and track their status.",
          },
        ].map(({ href, icon: Icon, title, text }) => (
          <Link
            key={href}
            href={href}
            className="group rounded-3xl bg-[#eee4f3] p-6 transition-colors hover:bg-[#e5d7ec]"
          >
            <div className="flex items-center justify-between">
              <Icon size={22} aria-hidden="true" />
            </div>
            <h2 className="loubag-font mt-5 text-xl">{title}</h2>
            <p className="mt-2 text-xs leading-6 text-[#95778c]">{text}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}
