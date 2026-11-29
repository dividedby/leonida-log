"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { postOpened } from "./postOpened";

/**
 * Renders nothing. On mount, and whenever the page's URL or stamp changes,
 * tells the service worker which page was opened and with which gate stamp
 * (ADR 0013). Inert without an active worker.
 */
export function PageOpened({ stamp }: { stamp: string }) {
  // Subscribes to path changes; the query string is read in the effect so
  // onboarding's ?chapter= steps count as separate pages.
  const pathname = usePathname();
  const posted = useRef<string | null>(null);

  // No dependency list: a soft navigation that only changes the query string
  // re-renders this without changing pathname. `posted` stops repeats.
  useEffect(() => {
    const url = `${pathname}${window.location.search}`;
    const key = `${url}\n${stamp}`;
    if (posted.current === key) return;
    const sent = postOpened(navigator.serviceWorker?.controller, url, stamp);
    if (sent) posted.current = key;
  });

  return null;
}
