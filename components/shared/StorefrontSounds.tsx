"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useCustomerSession } from "@/hooks/useCustomerSession";
import { useDocumentTitleCount } from "@/hooks/useDocumentTitleCount";
import { useNotifications } from "@/hooks/useNotifications";
import { subscribeToCustomerNotifications } from "@/lib/customer-notification-updates";
import {
  playSoundEffect,
  preloadSoundEffects,
  unlockSoundEffects,
} from "@/lib/sound-effects";

const nativeSelection = 'select, input[type="checkbox"], input[type="radio"]';
const selection =
  '[aria-pressed], [role="option"], [role="tab"], [role="radio"], [role="checkbox"], [role="switch"], [data-sound-effect="select"]';
const control = `a[href], button, input, select, textarea, summary, [role="button"], [role="link"], ${selection}`;
const disabled = ':disabled, [aria-disabled="true"], [inert]';

export default function StorefrontSounds() {
  const cache = useQueryClient();
  const customerId = useCustomerSession().data?.customer.id;
  const unreadNotifications = useNotifications(customerId, "unread", 1);
  useDocumentTitleCount(unreadNotifications.data?.count);

  useEffect(() => {
    if (!customerId) return;
    return subscribeToCustomerNotifications(customerId, () => {
      void cache.invalidateQueries({
        queryKey: ["customer", "notifications", customerId],
      });
    });
  }, [cache, customerId]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!event.isTrusted || !(target instanceof Element)) return;
      if (target.closest(disabled)) return;

      const action = target.closest(control);
      const label = target.closest("label");
      // The forwarded click or change on a labeled control supplies the sound.
      if (!action && label instanceof HTMLLabelElement && label.control) return;
      unlockSoundEffects();
      if (
        action?.matches(
          `${nativeSelection}, [data-sound-effect="clear-notifications"]`,
        )
      )
        return;

      if (action?.closest("[data-sound-nav]")) {
        void playSoundEffect("press");
      } else {
        void playSoundEffect(action?.matches(selection) ? "select" : "tap");
      }
    };

    const onChange = (event: Event) => {
      if (
        event.isTrusted &&
        event.target instanceof Element &&
        event.target.matches(nativeSelection) &&
        !event.target.closest(disabled)
      ) {
        void playSoundEffect("select");
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isTrusted) unlockSoundEffects();
    };

    document.addEventListener("click", onClick, true);
    document.addEventListener("change", onChange, true);
    document.addEventListener("keydown", onKeyDown, true);
    const timeout = window.setTimeout(preloadSoundEffects, 0);

    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("change", onChange, true);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, []);

  return null;
}
