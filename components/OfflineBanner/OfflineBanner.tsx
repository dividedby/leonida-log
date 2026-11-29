"use client";

import { useEffect } from "react";
import { reloadWhenBackOnline, useOffline } from "@/lib/offline/store";
import styles from "./OfflineBanner.module.css";

/**
 * A slim Gulf-teal strip above the page, shown while the phone is offline and
 * hidden otherwise (ADR 0013). It sits in the root layout, takes its own
 * height and says only "Offline"; the ring before the text is decorative CSS.
 * Also reloads a saved page once when the connection returns.
 */
export function OfflineBanner() {
  const offline = useOffline();
  useEffect(() => reloadWhenBackOnline(), []);
  if (!offline) return null;
  return (
    <div className={styles.banner} role="status">
      Offline
    </div>
  );
}
