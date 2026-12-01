import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import SignOut from "@/components/auth/sign-out";
interface ProfileErrorProps {
  message: string;
}
export default function ProfileError({ message }: ProfileErrorProps) {
  return (
    <main className="mx-auto max-w-lg px-5 py-16 pb-32 text-[#61364e]">
      <h1 className="loubag-font text-3xl">Your account</h1>
      <p role="alert" className="my-6 leading-7">
        {message}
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
}
