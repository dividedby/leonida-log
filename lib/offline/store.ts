"use client";

import {
  createContext,
  createElement,
  useContext,
  useSyncExternalStore,
} from "react";
import type { ReactNode } from "react";

/*
 * Whether the phone is offline (ADR 0013, "Signal"). Offline is any of:
 * `navigator.onLine` is false; the worker served a saved page (`data-offline`
 * on <html>); a write just failed for lack of network (`setOffline(true)`,
 * cleared by the next `online` event). The server renders online, so the
 * first client render matches and the banner appears after hydration.
 */

const listeners = new Set<() => void>();
let writeFailed = false;

function notify() {
  for (const listener of listeners) listener();
}

function onOnline() {
  writeFailed = false;
  notify();
}

function onOffline() {
  notify();
}

export function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) {
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    }
  };
}

const onSavedPage = () => document.documentElement.hasAttribute("data-offline");

export function getSnapshot(): boolean {
  return writeFailed || !navigator.onLine || onSavedPage();
}

export function getServerSnapshot(): boolean {
  return false;
}

/** Marks the phone offline after a failed write; the next `online` event clears it. */
export function setOffline(offline: boolean): void {
  writeFailed = offline;
  notify();
}

/**
 * Reloads a saved page once when the connection returns, to get the fresh
 * one. A live page, even one a failed write marked offline, only clears.
 * Returns the cleanup.
 */
export function reloadWhenBackOnline(
  reload: () => void = () => window.location.reload(),
): () => void {
  let done = false;
  const onBack = () => {
    if (done || !onSavedPage()) return;
    done = true;
    reload();
  };
  window.addEventListener("online", onBack);
  return () => window.removeEventListener("online", onBack);
}

const PreviewContext = createContext<boolean | null>(null);

/** Shows `useOffline()` consumers inside it a fixed state (the /components page); never touches the store. */
export function OfflinePreview({
  offline,
  children,
}: {
  offline: boolean;
  children: ReactNode;
}) {
  return createElement(PreviewContext.Provider, { value: offline }, children);
}

export function useOffline(): boolean {
  const preview = useContext(PreviewContext);
  const live = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return preview ?? live;
}
