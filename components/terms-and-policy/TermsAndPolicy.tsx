import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { policySections } from "@/components/terms-and-policy/data";

export default function TermsAndPolicy() {
  return (
    <main className="mx-auto max-w-3xl px-4 pt-10 pb-16 text-foreground sm:px-8 sm:pt-16">
      <Link href="/" className="back-button">
        <ArrowLeft aria-hidden="true" />
        Back to home
      </Link>
      <h1 className="loubag-font mt-6 text-3xl sm:text-5xl">
        Terms and Policy
      </h1>
      <article className="mt-8 divide-y divide-border rounded-[2rem] border border-border bg-white/80 px-6 sm:px-10">
        {policySections.map(({ id, title, text }) => (
          <section key={id} aria-labelledby={id} className="py-6">
            <h2 id={id} className="loubag-font text-xl sm:text-2xl">
              {title}
            </h2>
            <p className="mt-3 text-sm leading-7 sm:text-base">{text}</p>
          </section>
        ))}
        <section aria-labelledby="policy-contact" className="py-6">
          <h2 id="policy-contact" className="loubag-font text-xl sm:text-2xl">
            Contact
          </h2>
          <p className="mt-3 text-sm leading-7 sm:text-base">
            Message Tas Made on{" "}
            <a
              href="https://www.instagram.com/tas.made/"
              className="font-medium underline underline-offset-4"
            >
              Instagram
            </a>{" "}
            or{" "}
            <a
              href="https://www.facebook.com/profile.php?id=61577835062584"
              className="font-medium underline underline-offset-4"
            >
              Facebook
            </a>{" "}
            for help with your order or a question about these policies.
          </p>
        </section>
      </article>
    </main>
  );
}
