"use client";
import { usePathname } from "next/navigation";
import SiteFooter from "./site-footer";
import BottomNav from "./bottom-nav";
import MusicToggle from "./music-toggle";
import SakuraCursor from "./sakura-cursor";
export default function StorefrontExtras() {
  const pathname = usePathname();
  if (pathname === "/login" || pathname === "/signup") return <SakuraCursor />;
  if (pathname === "/cms" || pathname.startsWith("/cms/")) return null;
  return (
    <>
      <SiteFooter />
      <BottomNav />
      <MusicToggle />
      <SakuraCursor />
    </>
  );
}
