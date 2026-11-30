"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { postOpened } from "./postOpened";

/**
 * Renders nothing. On mount, whenever the page's URL or stamp changes, and
 * when a worker takes control of the page, tells the service worker which page
 * was opened and with which gate stamp (ADR 0013). Inert without an active
 * worker.
 */
export function PageOpened({ stamp }: { stamp: string }) {
  // Subscribes to path changes; the query string is read when posting so
  // onboarding's ?chapter= steps count as separate pages.
  const pathname = usePathname();
  const latest = useRef({ pathname, stamp });
  const posted = useRef<string | null>(null);

  // `posted` stops repeats of the same URL and stamp.
  const send = useCallback(() => {
    const { pathname, stamp } = latest.current;
    const url = `${pathname}${window.location.search}`;
    const key = `${url}\n${stamp}`;
    if (posted.current === key) return;
    const sent = postOpened(navigator.serviceWorker?.controller, url, stamp);
    if (sent) posted.current = key;
  }, []);

  // No dependency list: a soft navigation that only changes the query string
  // re-renders this without changing pathname.
  useEffect(() => {
    latest.current = { pathname, stamp };
    send();
  });

  // The first page after the worker installs has no controller at mount, so
  // the post above is lost; the worker claims the page a moment later.
  useEffect(() => {
    const container = navigator.serviceWorker;
    if (!container) return;
    container.addEventListener("controllerchange", send);
    return () => container.removeEventListener("controllerchange", send);
  }, [send]);

  return null;
}
