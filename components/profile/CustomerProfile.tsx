import Link from "next/link";
import { Mail, Phone } from "lucide-react";
import AccountPaper from "@/components/profile/AccountPaper";
import NotificationHistory from "@/components/profile/NotificationHistory";
import NotificationEmailSettings from "@/components/profile/NotificationEmailSettings";
import SignOut from "@/components/auth/sign-out";
import CustomerPhoto from "@/components/auth/customer-photo";
import GettingStartedButton from "@/components/onboarding/GettingStartedButton";
import { profileLinks } from "@/components/profile/data";
import type { requireCustomer } from "@/lib/auth/customer";

interface CustomerProfileProps {
  customer: Awaited<ReturnType<typeof requireCustomer>>["customer"];
}
export default function CustomerProfile({ customer }: CustomerProfileProps) {
  return (
    <main className="mx-auto max-w-4xl px-4 py-10 pb-32 text-[#61364e] sm:px-8 sm:py-16">
      <h1 className="loubag-font break-words text-3xl sm:text-5xl">
        Hello, {customer.name}.
      </h1>
      <p className="mt-4 text-sm leading-7 text-[#95778c]">
        A cozy home for you and your handmade favorites.
      </p>
      <GettingStartedButton customerId={customer.id} />
      <AccountPaper>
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
      </AccountPaper>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {profileLinks.map(({ href, icon: Icon, title, text }) => (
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
      <NotificationEmailSettings
        key={`email-settings-${customer.id}`}
        customerId={customer.id}
      />
      <NotificationHistory
        key={`notification-history-${customer.id}`}
        customerId={customer.id}
      />
    </main>
  );
}
