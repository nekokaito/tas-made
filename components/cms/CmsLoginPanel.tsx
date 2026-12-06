import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import CmsLoginForm from "@/components/cms/CmsLoginForm";

export default function CmsLoginPanel() {
  return (
    <main className="grid min-h-svh grid-rows-[auto_1fr] md:grid-rows-1 bg-[#fbf8f3] p-3 text-[#38272c] md:grid-cols-[minmax(0,0.93fr)_minmax(0,1fr)] lg:p-5">
      <div className="relative h-40 overflow-hidden rounded-sm sm:h-52 md:h-auto">
        <Image
          src="/4.jpg"
          alt="Blue and brown crochet bags stitched with white daisies"
          fill
          priority
          sizes="(min-width: 768px) 48vw, 100vw"
          className="object-cover object-[50%_48%]"
        />
        <Image
          src="/tas-logo.png"
          alt="Tas Made"
          width={180}
          height={183}
          className="absolute -left-3 top-1 w-28 -rotate-6 drop-shadow-sm md:left-0 md:top-3 md:w-40"
        />
      </div>
      <div className="flex flex-col px-3 pb-10 sm:px-8 md:px-10 lg:px-16">
        <nav
          aria-label="Storefront"
          className="flex py-5 md:justify-end md:pt-2"
        >
          <Link href="/" className="back-button">
            <ArrowLeft aria-hidden="true" /> Back to storefront
          </Link>
        </nav>
        <div className="mx-auto w-full max-w-[24rem] md:my-auto md:pb-16">
          <h1 className="loubag-font text-[clamp(2.4rem,4vw,3.4rem)] font-medium leading-tight tracking-tight text-[#591d36]">
            Admin sign in
          </h1>
          <CmsLoginForm />
        </div>
      </div>
    </main>
  );
}
