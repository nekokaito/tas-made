"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const TITLE_COUNT_PREFIX = /^\(\d+\)\s*/;

/**
 * Prefixes `document.title` with `(${count}) ` while unread notifications exist,
 * keeping the current route title intact across client-side navigations.
 */
export function useDocumentTitleCount(count: number | undefined) {
  const pathname = usePathname();

  useEffect(() => {
    const unread = typeof count === "number" && count > 0 ? count : 0;

    const syncTitle = () => {
      const baseTitle = document.title.replace(TITLE_COUNT_PREFIX, "");
      if (!baseTitle) return;
      const nextTitle = unread > 0 ? `(${unread}) ${baseTitle}` : baseTitle;
      if (document.title !== nextTitle) {
        document.title = nextTitle;
      }
    };

    syncTitle();

    const titleElement = document.querySelector("title");
    if (!titleElement) {
      return () => {
        const cleanTitle = document.title.replace(TITLE_COUNT_PREFIX, "");
        if (document.title !== cleanTitle) {
          document.title = cleanTitle;
        }
      };
    }

    const observer = new MutationObserver(syncTitle);
    observer.observe(titleElement, {
      childList: true,
      characterData: true,
      subtree: true,
    });

    return () => {
      observer.disconnect();
      const cleanTitle = document.title.replace(TITLE_COUNT_PREFIX, "");
      if (document.title !== cleanTitle) {
        document.title = cleanTitle;
      }
    };
  }, [count, pathname]);
}
