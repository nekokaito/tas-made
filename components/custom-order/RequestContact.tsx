import { Facebook, Instagram } from "lucide-react";
import type { CustomOrder } from "@/lib/custom-orders";

const chatLink =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#71344f] px-4 py-2 text-sm text-[#71344f] hover:bg-[#eddbeb] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#925b79]";

interface RequestContactProps {
  status: CustomOrder["status"];
}

export default function RequestContact({ status }: RequestContactProps) {
  if (status !== "accepted") return null;
  const instagramId = process.env.NEXT_PUBLIC_INSTAGRAM_USER_ID;
  const facebookId =
    process.env.NEXT_PUBLIC_FACEBOOK_USER_ID || "61577835062584";
  return (
    <div className="mt-5">
      <p>Need to change or cancel this request? Contact the admin:</p>
      <nav
        aria-label="Contact admin about your request"
        className="mt-3 flex flex-wrap gap-3"
      >
        <a
          href={
            instagramId
              ? `https://www.instagram.com/direct/t/${encodeURIComponent(instagramId)}`
              : "https://ig.me/m/tas.made"
          }
          target="_blank"
          rel="noopener noreferrer"
          className={chatLink}
        >
          <Instagram size={18} aria-hidden="true" /> Instagram chat
        </a>
        <a
          href={`https://www.messenger.com/t/${encodeURIComponent(facebookId)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={chatLink}
        >
          <Facebook size={18} aria-hidden="true" /> Facebook chat
        </a>
      </nav>
    </div>
  );
}
