"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { gsap } from "gsap";
import {
  Bell,
  BookOpen,
  ChevronRight,
  Clapperboard,
  Heart,
  House,
  Menu,
  MessageCircle,
  Package,
  Scissors,
  ShoppingBag,
  Store,
  X,
} from "lucide-react";
import CustomerAvatar from "@/components/auth/customer-avatar";
import SignOut from "@/components/auth/sign-out";
import { useCustomerSession } from "@/hooks/useCustomerSession";
import styles from "./mobile-sidebar.module.css";

export function SidebarNavigation({ close }: { close: () => void }) {
  const pathname = usePathname();
  const session = useCustomerSession();
  const customer = session.data?.customer;
  const groups = [
    {
      title: "Explore",
      links: [
        { href: "/", label: "Home", icon: House },
        { href: "/products", label: "Shop all", icon: Store },
        { href: "/custom-order", label: "Custom orders", icon: Scissors },
        { href: "/reels", label: "Reels", icon: Clapperboard },
      ],
    },
    {
      title: "Your collection",
      links: [
        { href: "/bag", label: "Shopping bag", icon: ShoppingBag },
        ...(customer
          ? [
              { href: "/wishlist", label: "Favorites", icon: Heart },
              { href: "/orders", label: "My orders", icon: Package },
              {
                href: "/profile#notifications",
                label: "Notifications",
                icon: Bell,
              },
            ]
          : []),
      ],
    },
    {
      title: "Help & information",
      links: [
        {
          href: "/terms-and-policy",
          label: "Terms and policy",
          icon: BookOpen,
        },
        { href: "/complaint", label: "Send a complaint", icon: MessageCircle },
      ],
    },
  ];

  return (
    <>
      {customer && (
        <Link className={styles.account} href="/profile" onClick={close}>
          <CustomerAvatar showTitle={false} />
          <span>
            <strong>{customer.name || "Your account"}</strong>
            <small>View profile</small>
          </span>
          <ChevronRight size={16} />
        </Link>
      )}
      <nav aria-label="Storefront menu">
        {groups.map(({ title, links }) => (
          <section key={title} className={styles.section}>
            <h3>{title}</h3>
            {links.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={close}
                aria-current={pathname === href ? "page" : undefined}
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </Link>
            ))}
          </section>
        ))}
      </nav>
      {customer ? (
        <SignOut />
      ) : (
        !session.isPending && (
          <Link href="/login" className={styles.signIn} onClick={close}>
            Sign in
          </Link>
        )
      )}
    </>
  );
}

export default function MobileSidebar() {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);

  useLayoutEffect(() => {
    const modal = dialog.current;
    if (!open || !modal) return;
    modal.showModal();
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      timeline.current = gsap
        .timeline({ onReverseComplete: () => setOpen(false) })
        .fromTo(
          backdrop.current,
          { opacity: 0 },
          { opacity: 1, duration: 0.28 },
          0,
        )
        .fromTo(
          panel.current,
          { xPercent: -102 },
          { xPercent: 0, duration: 0.38, ease: "power3.out" },
          0,
        );
    }
    return () => {
      timeline.current?.revert();
      timeline.current = null;
      modal.close();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 48rem)");
    const resize = () => {
      if (desktop.matches) setOpen(false);
    };
    desktop.addEventListener("change", resize);
    resize();
    return () => desktop.removeEventListener("change", resize);
  }, [open]);

  function dismiss() {
    if (timeline.current && timeline.current.progress() > 0)
      timeline.current.timeScale(1.5).reverse();
    else setOpen(false);
  }

  return (
    <>
      <button
        type="button"
        className="md:hidden size-11 grid place-items-center"
        aria-label="Menu"
        aria-haspopup="dialog"
        aria-controls="storefront-sidebar"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Menu size={24} />
      </button>
      <dialog
        ref={dialog}
        id="storefront-sidebar"
        className={styles.modal}
        aria-labelledby="sidebar-title"
        onCancel={(event) => {
          event.preventDefault();
          dismiss();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) dismiss();
        }}
      >
        {open && (
          <>
            <div
              ref={backdrop}
              className={styles.backdrop}
              aria-hidden="true"
            />
            <div ref={panel} className={styles.paper}>
              <header className={styles.heading}>
                <Image
                  src="/tas-logo.png"
                  alt=""
                  width={40}
                  height={40}
                  className="object-contain"
                />
                <h2 id="sidebar-title" className="loubag-font">
                  Tas Made
                </h2>
                <button type="button" aria-label="Close menu" onClick={dismiss}>
                  <X size={20} />
                </button>
              </header>
              <SidebarNavigation close={() => setOpen(false)} />
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
