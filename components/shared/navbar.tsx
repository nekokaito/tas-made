"use client";

import {
  Menu,
  ShoppingBag,
  Home,
  Heart,
  PackageSearch,
  Scissors,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import * as Tooltip from "@radix-ui/react-tooltip";
import { selectCartItemCount, useCartStore } from "@/lib/cart-store";
import { useFavorites } from "@/hooks/useFavorites";
import { useCustomerSession } from "@/hooks/useCustomerSession";
import CustomerAvatar from "@/components/auth/customer-avatar";
import NotificationBell from "@/components/shared/NotificationBell";
import NavbarTooltip from "@/components/shared/NavbarTooltip";
import CircleFadingPlay from "@/components/ui/CircleFadingPlay";
import BagTrigger from "./bag-trigger";
import styles from "./navbar.module.css";

export default function Header() {
  const pathname = usePathname();
  const isProfile = pathname === "/profile";
  const itemCount = useCartStore(selectCartItemCount);
  const favoriteCount = useFavorites().displayCount;
  const session = useCustomerSession();
  const customer = session.data?.customer;

  const navItems = [
    { href: "/", icon: Home, label: "Home" },
    { href: "/products", icon: PackageSearch, label: "Products" },
    { href: "/custom-order", icon: Scissors, label: "Custom orders" },
    { href: "/reels", icon: CircleFadingPlay, label: "Reels" },
  ];

  return (
    <Tooltip.Provider delayDuration={200}>
      <header className="bg-primary" data-sound-nav>
        <div className="flex items-center justify-between px-4 md:px-8 py-4 md:py-6">
          {/* Menu Icon - Mobile Only */}
          <NavbarTooltip label="Menu">
            <button type="button" aria-label="Menu" className="md:hidden">
              <Menu className="w-6 h-6 text-foreground" />
            </button>
          </NavbarTooltip>

          {/* Logo */}
          <div className="flex w-auto gap-2 justify-center items-center">
            <Image
              src="/tas-logo.png"
              alt="Tas Made Logo"
              width={40}
              height={30}
              className="object-contain"
            />
            <h1 className="loubag-font lg:text-2xl md:text-xl text-foreground flex-1 text-center md:flex-none">
              Tas Made
            </h1>
          </div>
          <div className="flex items-center gap-4 md:gap-6">
            {navItems.map(({ href, icon: Icon, label }) => {
              const active = pathname === href;
              return (
                <NavbarTooltip key={href} label={label}>
                  <Link
                    href={href}
                    aria-label={label}
                    className="relative flex-col items-center gap-1 hidden md:flex"
                  >
                    {active && (
                      <motion.div
                        layoutId="navHighlight"
                        className="absolute inset-0 rounded-full bg-accent"
                        transition={{
                          type: "spring",
                          stiffness: 500,
                          damping: 30,
                        }}
                      />
                    )}

                    {/* icon */}
                    <div className="w-10 h-10 rounded-full flex items-center justify-center relative z-10">
                      <Icon
                        className={`w-5 h-5 transition-colors ${
                          active ? "text-primary-foreground" : "text-black"
                        }`}
                      />
                    </div>
                  </Link>
                </NavbarTooltip>
              );
            })}
          </div>

          {/* Right Icons */}
          <div className="flex items-center gap-4 md:gap-6">
            {customer && <NotificationBell />}

            <NavbarTooltip label="Bag">
              <BagTrigger
                data-bag-target="desktop"
                aria-label={`View bag, ${itemCount} ${itemCount === 1 ? "item" : "items"}`}
                className="relative flex-col items-center gap-1 hidden md:flex"
              >
                <ShoppingBag className="w-6 h-6 text-foreground" />
                {itemCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-3 -top-3 flex min-w-5 h-5 items-center justify-center rounded-full bg-accent px-1 text-xs font-bold text-primary-foreground"
                  >
                    {itemCount}
                  </span>
                )}
              </BagTrigger>
            </NavbarTooltip>

            {customer && (
              <NavbarTooltip label="Favorites">
                <Link
                  href="/wishlist"
                  aria-label={`View favorites, ${favoriteCount} ${favoriteCount === 1 ? "item" : "items"}`}
                  className="relative flex-col items-center gap-1 hidden md:flex"
                >
                  <Heart className="w-6 h-6 text-foreground" />
                  {favoriteCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -right-3 -top-3 flex min-w-5 h-5 items-center justify-center rounded-full bg-accent px-1 text-xs font-bold text-primary-foreground"
                    >
                      {favoriteCount}
                    </span>
                  )}
                </Link>
              </NavbarTooltip>
            )}
            {customer ? (
              <NavbarTooltip label="Profile">
                <Link
                  href="/profile"
                  aria-label="Your profile"
                  aria-current={isProfile ? "page" : undefined}
                  className={`flex-col items-center gap-1 hidden md:flex ${styles.profileLink}`}
                >
                  <span className={styles.profileAvatar}>
                    <CustomerAvatar showTitle={false} />
                    {isProfile && (
                      <span
                        className={styles.profileArrival}
                        aria-hidden="true"
                      />
                    )}
                  </span>
                </Link>
              </NavbarTooltip>
            ) : (
              !session.isPending && (
                <Link href="/login" className={styles.loginLink}>
                  <span>Login</span>
                </Link>
              )
            )}
          </div>
        </div>
      </header>
    </Tooltip.Provider>
  );
}
