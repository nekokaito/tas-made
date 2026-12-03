"use client";
import { usePathname } from "next/navigation";
import SiteFooter from "./site-footer";
import BottomNav from "./bottom-nav";
import MusicToggle from "./music-toggle";
import SakuraCursor from "./sakura-cursor";
import StorefrontSounds from "./StorefrontSounds";
import dynamic from "next/dynamic";
import { useBagDrawer } from "@/lib/bag-drawer-store";

const BagDrawer = dynamic(() => import("./bag-drawer"), { ssr: false });
export default function StorefrontExtras() {
  const pathname = usePathname();
  const hasOpened = useBagDrawer((state) => state.hasOpened);
  if (pathname === "/cms" || pathname.startsWith("/cms/")) return null;
  const authPage = pathname === "/login" || pathname === "/signup";
  return (
    <>
      {!authPage && (
        <>
          <SiteFooter />
          <BottomNav />
          {hasOpened && <BagDrawer />}
          <MusicToggle />
        </>
      )}
      <SakuraCursor />
      <StorefrontSounds />
    </>
  );
}
