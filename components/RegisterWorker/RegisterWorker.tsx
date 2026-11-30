"use client";

import { useEffect } from "react";
import { SW_KILLED } from "@/lib/offline/kill-switch";
import { syncWorker } from "./syncWorker";

/**
 * Renders nothing. Once on mount, registers the service worker in a
 * production build, or removes every registration and `leonida-*` cache in
 * kill mode and outside production (ADR 0013). Only the root layout mounts it.
 */
export function RegisterWorker() {
  useEffect(() => {
    void syncWorker(
      navigator.serviceWorker,
      {
        production: process.env.NODE_ENV === "production",
        killed: SW_KILLED,
      },
      typeof caches === "undefined" ? undefined : caches,
    );
  }, []);
  return null;
}
