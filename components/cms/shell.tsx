"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { LoaderCircle, LogOut, Menu, Settings, UserRound } from "lucide-react";
import { Trigger as DialogTrigger } from "@radix-ui/react-dialog";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import CmsNotificationDropdown from "@/components/cms/CmsNotificationDropdown";
import CmsAdminAvatar from "@/components/cms/CmsAdminAvatar";
import CmsUnreadBadge from "@/components/cms/CmsUnreadBadge";
import {
  CmsAdminId,
  useCmsNotificationSummary,
  useCmsNotificationUpdates,
} from "@/hooks/useCmsNotifications";
import { useDocumentTitleCount } from "@/hooks/useDocumentTitleCount";
import { cmsApi, labels } from "@/lib/cms/client";
import { cmsSectionIcons } from "@/lib/cms/section-icons";
import { CmsProfileContext, type CmsAdminProfile } from "@/hooks/useCmsProfile";

interface CmsShellProps {
  children: React.ReactNode;
  profile: CmsAdminProfile;
  adminId: string;
}

const bottomLinks = [
  { section: "dashboard", label: "Home" },
  { section: "orders", label: labels.orders },
  { section: "payments", label: labels.payments },
  { section: "notifications", label: "Alerts" },
];

export function CmsShell({
  children,
  profile: initialProfile,
  adminId,
}: CmsShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [profile, setProfile] = useState(initialProfile);
  const summary = useCmsNotificationSummary(adminId);
  useCmsNotificationUpdates(adminId, summary.data);
  const counts: Partial<Record<string, number>> = summary.data?.counts ?? {};
  useDocumentTitleCount(counts.notifications);
  const currentSection = pathname.split("/")[2] || "dashboard";
  const storefrontLink = (
    <Link
      href="/"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="View storefront (opens in a new tab)"
      title="View storefront"
      className="inline-flex w-fit shrink-0 items-center gap-2 rounded-md text-[#292336] hover:text-[#6c4c85] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Image
        src="/tas-logo.png"
        alt=""
        width={40}
        height={30}
        className="h-[30px] w-10 object-contain"
      />
      <span className="loubag-font whitespace-nowrap text-xl lg:text-2xl">
        Tas Made
      </span>
    </Link>
  );
  const sidebarContent = (
    <>
      {storefrontLink}
      <span className="mt-1 text-sm text-muted-foreground">
        Store management
      </span>
      <nav
        aria-label="CMS"
        className="mt-5 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain"
      >
        {Object.entries(labels)
          .filter(([section]) => section !== "profile")
          .map(([section, title]) => {
            const Icon = cmsSectionIcons[section];
            return (
              <Link
                key={section}
                onClick={() => setMenuOpen(false)}
                href={`/cms/${section}`}
                aria-current={
                  pathname === `/cms/${section}` ? "page" : undefined
                }
                className={`flex shrink-0 items-center gap-2 rounded-lg min-h-11 px-3 py-2 text-sm ${pathname === `/cms/${section}` ? "bg-[#eee8f4] font-semibold text-[#6c4c85]" : "hover:bg-[#f7f6f9]"}`}
              >
                <Icon aria-hidden="true" className="size-4 shrink-0" />
                {title}
                <span className="ml-auto">
                  <CmsUnreadBadge count={counts[section]} />
                </span>
              </Link>
            );
          })}
      </nav>
      <div className="mt-4 shrink-0">
        <div className="border-t pt-3">
          <div className="flex items-center gap-1 lg:-mx-4">
            <CmsAdminAvatar name={profile.name} imageUrl={profile.image_url} />
            <p
              className="min-w-0 flex-1 truncate pl-1 text-[13px] font-semibold lg:text-xs"
              title={profile.name}
            >
              {profile.name}
            </p>
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-11 shrink-0 data-[active=true]:bg-[#eee8f4] data-[state=open]:bg-[#eee8f4] lg:size-9"
                  data-active={currentSection === "profile"}
                  aria-label={busy ? "Signing out" : "Settings"}
                  title="Settings"
                  disabled={busy}
                >
                  {busy ? (
                    <LoaderCircle aria-hidden="true" className="animate-spin" />
                  ) : (
                    <Settings aria-hidden="true" />
                  )}
                </Button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  side="top"
                  sideOffset={6}
                  collisionPadding={8}
                  className="z-[60] min-w-36 rounded-xl border bg-white p-1 text-sm text-[#292336] shadow-lg"
                >
                  <DropdownMenu.Item
                    asChild
                    className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-3 outline-none data-[highlighted]:bg-[#eee8f4]"
                    onSelect={() => setMenuOpen(false)}
                  >
                    <Link href="/cms/profile">
                      <UserRound aria-hidden="true" className="size-4" />
                      My profile
                    </Link>
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-3 outline-none data-[highlighted]:bg-[#eee8f4]"
                    onSelect={async () => {
                      setBusy(true);
                      setError("");
                      try {
                        await cmsApi("session", { method: "DELETE" });
                        router.replace("/cms/login");
                        router.refresh();
                      } catch (error) {
                        setError((error as Error).message);
                        setBusy(false);
                      }
                    }}
                  >
                    <LogOut aria-hidden="true" className="size-4" />
                    Sign out
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </div>
        </div>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
    </>
  );
  return (
    <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
      <div className="min-h-screen bg-[#f7f6f9] text-[#292336] lg:grid lg:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="hidden flex-col overflow-hidden border-r bg-white p-6 lg:sticky lg:top-0 lg:flex lg:h-dvh">
          {sidebarContent}
        </aside>
        <div className="min-w-0">
          <header className="sticky top-0 z-30 flex min-h-16 items-center gap-3 border-b bg-white/95 px-4 py-3 backdrop-blur-md lg:px-10">
            <DialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                aria-label="Open CMS menu"
              >
                <Menu aria-hidden="true" className="size-5" />
              </Button>
            </DialogTrigger>
            <div className="flex items-center lg:hidden">{storefrontLink}</div>
            <p className="hidden min-w-0 truncate text-sm font-medium text-muted-foreground lg:block">
              {labels[currentSection] || "Store management"}
            </p>
            <CmsAdminId.Provider value={adminId}>
              <CmsNotificationDropdown count={counts.notifications} />
            </CmsAdminId.Provider>
          </header>
          <main className="min-w-0 p-4 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:p-8 sm:pb-[calc(7rem+env(safe-area-inset-bottom))] lg:p-10">
            <CmsAdminId.Provider value={adminId}>
              <CmsProfileContext.Provider
                value={{
                  profile,
                  updateProfile: (changes) =>
                    setProfile((current) => ({ ...current, ...changes })),
                }}
              >
                {children}
              </CmsProfileContext.Provider>
            </CmsAdminId.Provider>
          </main>
        </div>
        <nav
          aria-label="CMS quick navigation"
          className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto grid max-w-lg grid-cols-5 gap-1 rounded-full border border-[#d9cde4] bg-[#ddd3eeed] p-2 shadow-lg backdrop-blur-md sm:gap-2 lg:hidden"
        >
          {bottomLinks.map(({ section, label }) => {
            const Icon = cmsSectionIcons[section];
            const active = currentSection === section;
            return (
              <Link
                key={section}
                href={`/cms/${section}`}
                aria-current={active ? "page" : undefined}
                className={`flex h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-full px-1 text-[10px] leading-tight font-medium transition-colors ${active ? "bg-[#6c4c85] text-white" : "text-[#554361] hover:bg-white/50"}`}
              >
                <span className="relative">
                  <Icon aria-hidden="true" className="size-5" />
                  <span className="absolute -top-2 left-3 grid">
                    <CmsUnreadBadge count={counts[section]} />
                  </span>
                </span>
                {label}
              </Link>
            );
          })}
          <DialogTrigger asChild>
            <button
              type="button"
              className="flex h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-full px-1 text-[10px] leading-tight font-medium text-[#554361] hover:bg-white/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Open all CMS routes"
            >
              <Menu aria-hidden="true" className="size-5" />
              Menu
            </button>
          </DialogTrigger>
        </nav>
      </div>
      <DialogContent className="left-0 top-0 flex h-dvh max-h-dvh w-[min(20rem,calc(100%-2rem))] max-w-none translate-x-0 translate-y-0 flex-col overflow-hidden rounded-none rounded-r-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <DialogTitle className="sr-only">Store management menu</DialogTitle>
        <DialogDescription className="sr-only">
          Navigate to any CMS section or manage your session.
        </DialogDescription>
        {sidebarContent}
      </DialogContent>
    </Dialog>
  );
}
