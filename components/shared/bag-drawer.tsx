"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { gsap } from "gsap";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useBagDrawer } from "@/lib/bag-drawer-store";
import {
  selectCartItemCount,
  selectCartSubtotal,
  useCartStore,
} from "@/lib/cart-store";
import { productHref } from "@/lib/product-url";
import { productImagePlaceholder } from "@/lib/product-images";
import styles from "./bag-drawer.module.css";

const formatPrice = (amount: number) =>
  new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" }).format(
    amount,
  );

export default function BagDrawer() {
  const isOpen = useBagDrawer((state) => state.isOpen);
  const close = useBagDrawer((state) => state.close);
  const items = useCartStore((state) => state.items);
  const changeQuantity = useCartStore((state) => state.changeQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const count = useCartStore(selectCartItemCount);
  const subtotal = useCartStore(selectCartSubtotal);
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const restoreScroll = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    const modal = dialog.current;
    if (!modal || !panel.current || !overlay.current) return;
    if (!isOpen && !modal.open) return;
    const desktop = window.matchMedia("(min-width: 768px)").matches;
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (isOpen && !modal.open) {
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      restoreScroll.current = () => {
        document.body.style.overflow = previousOverflow;
      };
      // A closed dialog has no layout box. Measure only after showModal(),
      // within this layout effect so its off-screen start precedes the paint.
      modal.showModal();
      gsap.set(panel.current, {
        xPercent: desktop ? 100 : 0,
        yPercent: desktop ? 0 : 100,
      });
      gsap.set(overlay.current, { opacity: 0 });
    }
    const timeline = gsap.timeline({
      onComplete: () => {
        if (!isOpen) {
          modal.close();
          restoreScroll.current?.();
          restoreScroll.current = null;
        }
      },
    });
    timeline
      .to(
        panel.current,
        {
          xPercent: !isOpen && desktop ? 100 : 0,
          yPercent: !isOpen && !desktop ? 100 : 0,
          duration: reducedMotion ? 0 : isOpen ? 0.42 : 0.28,
          ease: isOpen ? "power3.out" : "power2.in",
        },
        0,
      )
      .to(
        overlay.current,
        {
          opacity: isOpen ? 1 : 0,
          duration: reducedMotion ? 0 : 0.24,
        },
        0,
      );
    return () => {
      timeline.kill();
    };
  }, [isOpen]);

  useEffect(
    () => () => {
      dialog.current?.close();
      restoreScroll.current?.();
    },
    [],
  );

  return (
    <dialog
      ref={dialog}
      id="purchase-bag"
      className={styles.dialog}
      aria-labelledby="bag-title"
      aria-describedby="bag-description"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div
        ref={overlay}
        className={styles.overlay}
        aria-hidden="true"
        onClick={close}
      />
      <div ref={panel} className={styles.panel}>
        <header className={styles.heading}>
          <div>
            <h2 id="bag-title">
              Your bag<span>.</span> <small>{count}</small>
            </h2>
            <p id="bag-description">Handpicked with love, just for you.</p>
          </div>
          <button
            type="button"
            className={styles.iconButton}
            onClick={close}
            aria-label="Close bag"
            autoFocus
          >
            <X size={22} aria-hidden="true" />
          </button>
        </header>
        <div className={styles.scrollArea}>
          {items.length === 0 ? (
            <div className={styles.empty}>
              <ShoppingBag size={32} strokeWidth={1.4} aria-hidden="true" />
              <h3>Nothing in your bag yet</h3>
              <p>There&apos;s room for something lovely.</p>
              <Link
                href="/products"
                onClick={close}
                className={styles.shopLink}
              >
                Explore the shop <ArrowRight size={17} />
              </Link>
            </div>
          ) : (
            <ul className={styles.items}>
              {items.map(({ product, quantity }) => {
                const href = product.customOrderId
                  ? "/custom-order"
                  : productHref(product);
                return (
                  <li key={product.id} className={styles.item}>
                    <Link
                      href={href}
                      onClick={close}
                      className={styles.image}
                      aria-label={`View ${product.name}`}
                    >
                      <Image
                        src={product.image || productImagePlaceholder}
                        alt=""
                        fill
                        sizes="72px"
                        className="object-cover"
                      />
                    </Link>
                    <div className={styles.details}>
                      <Link href={href} onClick={close} className={styles.name}>
                        {product.name}
                      </Link>
                      <div className={styles.itemBottom}>
                        {product.customOrderId ? (
                          <span className={styles.custom}>
                            One custom piece
                          </span>
                        ) : (
                          <div
                            className={styles.quantity}
                            aria-label={`Quantity: ${quantity}`}
                          >
                            <button
                              type="button"
                              onClick={() => changeQuantity(product.id, -1)}
                              aria-label={`Decrease ${product.name} quantity`}
                            >
                              <Minus size={14} />
                            </button>
                            <span>{quantity}</span>
                            <button
                              type="button"
                              disabled={
                                product.stock !== undefined &&
                                quantity >= product.stock
                              }
                              onClick={() => changeQuantity(product.id, 1)}
                              aria-label={`Increase ${product.name} quantity`}
                            >
                              <Plus size={14} />
                            </button>
                          </div>
                        )}
                        <strong>{formatPrice(product.price * quantity)}</strong>
                      </div>
                    </div>
                    {!product.customOrderId && (
                      <button
                        type="button"
                        className={styles.iconButton}
                        onClick={() => removeItem(product.id)}
                        aria-label={`Remove ${product.name} from bag`}
                      >
                        <Trash2 size={17} />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        {items.length > 0 && (
          <footer className={styles.summary}>
            <div aria-live="polite">
              <span>
                Subtotal · {count} {count === 1 ? "item" : "items"}
              </span>
              <strong>{formatPrice(subtotal)}</strong>
            </div>
            <p>Delivery calculated at checkout.</p>
            <Link href="/checkout" onClick={close} className={styles.checkout}>
              Checkout <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </footer>
        )}
      </div>
    </dialog>
  );
}
