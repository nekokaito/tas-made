"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowUpRight,
  Bell,
  ChartNoAxesCombined,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Package,
  Tags,
  UserRound,
  Users,
  Video,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Trigger as DialogTrigger } from "@radix-ui/react-dialog";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import CmsUnreadBadge from "@/components/cms/CmsUnreadBadge";
import {
  CmsAdminId,
  useCmsNotificationSummary,
  useCmsNotificationUpdates,
} from "@/hooks/useCmsNotifications";
import { cmsApi, labels } from "@/lib/cms/client";

const routeIcons: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  products: Package,
  reels: Video,
  categories: Tags,
  users: Users,
  "custom-orders": MessageSquareText,
  orders: ClipboardList,
  payments: CreditCard,
  "payment-methods": Wallet,
  notifications: Bell,
  analytics: ChartNoAxesCombined,
  profile: UserRound,
};

interface CmsShellProps {
  children: React.ReactNode;
  name: string;
  adminId: string;
}

export function CmsShell({ children, name, adminId }: CmsShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const summary = useCmsNotificationSummary(adminId);
  useCmsNotificationUpdates(adminId, summary.data);
  const counts: Partial<Record<string, number>> = summary.data?.counts ?? {};
  const sidebarContent = (
    <>
      <Link href="/cms" className="text-2xl font-semibold tracking-tight">
        tas made<span className="text-[#a58ab9]">.</span>
      </Link>
      <span className="mt-1 text-xs tracking-widest text-muted-foreground">
        STORE MANAGEMENT
      </span>
      <nav aria-label="CMS" className="mt-6 flex flex-col gap-1">
        {Object.entries(labels).map(([section, title]) => {
          const Icon = routeIcons[section];
          return (
            <Link
              key={section}
              onClick={() => setMenuOpen(false)}
              href={`/cms/${section}`}
              aria-current={pathname === `/cms/${section}` ? "page" : undefined}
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
      <div className="mt-6 space-y-2 pt-4 lg:mt-auto">
        <p className="truncate text-sm text-muted-foreground">{name}</p>
        <Button variant="outline" asChild className="w-full">
          <Link href="/" target="_blank" rel="noopener noreferrer">
            View storefront <ArrowUpRight />
          </Link>
        </Button>
        <Button
          variant="ghost"
          className="w-full"
          disabled={busy}
          onClick={async () => {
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
          <LogOut />
          {busy ? "Signing out…" : "Sign out"}
        </Button>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
    </>
  );
  const currentSection = pathname.split("/")[2] || "dashboard";
  const bottomSections = ["dashboard", "products", "orders", "payments"];
  return (
    <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
      <div className="min-h-screen bg-[#f7f6f9] text-[#292336] lg:grid lg:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="hidden flex-col border-r bg-white p-6 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:overflow-y-auto">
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
            <div className="min-w-0">
              <Link href="/cms" className="font-semibold lg:hidden">
                tas made<span className="text-[#a58ab9]">.</span>
              </Link>
              <p className="truncate text-xs text-muted-foreground lg:text-sm lg:font-medium">
                {labels[currentSection] || "Store management"}
              </p>
            </div>
            <Button asChild variant="outline" className="ml-auto rounded-full">
              <Link
                href="/cms/notifications"
                aria-current={
                  currentSection === "notifications" ? "page" : undefined
                }
              >
                <Bell aria-hidden="true" />
                Notifications
                <CmsUnreadBadge count={counts.notifications} />
              </Link>
            </Button>
          </header>
          <main className="min-w-0 p-4 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:p-8 sm:pb-[calc(7rem+env(safe-area-inset-bottom))] lg:p-10">
            <CmsAdminId.Provider value={adminId}>
              {children}
            </CmsAdminId.Provider>
          </main>
        </div>
        <nav
          aria-label="CMS quick navigation"
          className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto grid max-w-lg grid-cols-5 gap-1 rounded-[2rem] border border-[#d9cde4] bg-[#ddd3eeed] p-2 shadow-lg backdrop-blur-md sm:gap-2 lg:hidden"
        >
          {bottomSections.map((section) => {
            const Icon = routeIcons[section];
            const active = currentSection === section;
            return (
              <Link
                key={section}
                href={`/cms/${section}`}
                aria-current={active ? "page" : undefined}
                className={`flex h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-3xl px-1 text-[10px] leading-tight font-medium transition-colors ${active ? "bg-[#6c4c85] text-white" : "text-[#554361] hover:bg-white/50"}`}
              >
                <span className="relative">
                  <Icon aria-hidden="true" className="size-5" />
                  <span className="absolute -top-2 left-4">
                    <CmsUnreadBadge count={counts[section]} />
                  </span>
                </span>
                {section === "dashboard" ? "Home" : labels[section]}
              </Link>
            );
          })}
          <DialogTrigger asChild>
            <button
              type="button"
              className="flex h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-3xl px-1 text-[10px] leading-tight font-medium text-[#554361] hover:bg-white/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Open all CMS routes"
            >
              <Menu aria-hidden="true" className="size-5" />
              Menu
            </button>
          </DialogTrigger>
        </nav>
      </div>
      <DialogContent className="left-0 top-0 flex h-dvh max-h-dvh w-[min(20rem,calc(100%-2rem))] max-w-none translate-x-0 translate-y-0 flex-col rounded-none rounded-r-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <DialogTitle className="sr-only">Store management menu</DialogTitle>
        <DialogDescription className="sr-only">
          Navigate to any CMS section or manage your session.
        </DialogDescription>
        {sidebarContent}
      </DialogContent>
    </Dialog>
  );
}
