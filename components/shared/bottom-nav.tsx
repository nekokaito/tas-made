"use client";

import {
  Home,
  ShoppingBag,
  Heart,
  User,
  PackageSearch,
  Scissors,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { selectCartItemCount, useCartStore } from "@/lib/cart-store";
import { useFavorites } from "@/hooks/useFavorites";
import { useCustomerSession } from "@/hooks/useCustomerSession";
import CustomerAvatar from "@/components/auth/customer-avatar";
import CircleFadingPlay from "@/components/ui/CircleFadingPlay";
import BagTrigger from "./bag-trigger";

export default function BottomNav() {
  const pathname = usePathname();
  const itemCount = useCartStore(selectCartItemCount);
  const favoriteCount = useFavorites().displayCount;
  const { data: session } = useCustomerSession();

  const navItems = [
    { href: "/", icon: Home },
    { href: "/products", icon: PackageSearch },
    { href: "/custom-order", icon: Scissors },
    ...(!session?.customer ? [{ href: "/reels", icon: CircleFadingPlay }] : []),
    { href: "/bag", icon: ShoppingBag },
    { href: "/wishlist", icon: Heart, requiresCustomer: true },
    { href: "/profile", icon: User, requiresCustomer: true },
  ];

  return (
    <nav
      className="fixed mx-3 bottom-3 left-0 right-0 md:hidden bg-[#ddd3eeda] border-t border-border rounded-4xl backdrop-blur-md"
      data-sound-nav
    >
      <div className="flex items-center justify-around py-4 relative">
        {navItems.map(({ href, icon: Icon, requiresCustomer }) => {
          if (requiresCustomer && !session?.customer) return null;
          const active = pathname === href;

          const content = (
            <>
              {/* animated background circle */}
              {active && (
                <motion.div
                  layoutId="bottomNavHighlight"
                  className="absolute w-10 h-10 rounded-full bg-primary"
                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                />
              )}

              {/* icon */}
              <div className="w-10 h-10 flex items-center justify-center relative z-10">
                {href === "/profile" ? (
                  <CustomerAvatar />
                ) : (
                  <Icon
                    className={`w-5 h-5 transition-colors ${
                      active ? "text-primary-foreground" : "text-foreground"
                    }`}
                  />
                )}
                {href === "/bag" && itemCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute right-0 top-0 flex min-w-5 h-5 items-center justify-center rounded-full bg-accent px-1 text-xs font-bold text-primary-foreground"
                  >
                    {itemCount}
                  </span>
                )}
                {href === "/wishlist" && favoriteCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute right-0 top-0 flex min-w-5 h-5 items-center justify-center rounded-full bg-accent px-1 text-xs font-bold text-primary-foreground"
                  >
                    {favoriteCount}
                  </span>
                )}
              </div>
            </>
          );
          if (href === "/bag")
            return (
              <BagTrigger
                key={href}
                data-bag-target="mobile"
                aria-label={`View bag, ${itemCount} ${itemCount === 1 ? "item" : "items"}`}
                className="relative flex flex-col items-center gap-1"
              >
                {content}
              </BagTrigger>
            );
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              data-favorite-target={href === "/wishlist" ? "mobile" : undefined}
              aria-label={
                href === "/custom-order"
                  ? "Custom orders"
                  : href === "/reels"
                    ? "Reels"
                    : href === "/wishlist"
                      ? `View favorites, ${favoriteCount} ${favoriteCount === 1 ? "item" : "items"}`
                      : href === "/profile"
                        ? "Your profile"
                        : undefined
              }
              className="relative flex flex-col items-center gap-1"
            >
              {content}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
