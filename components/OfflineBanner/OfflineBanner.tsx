"use client";

import { useOffline } from "@/lib/offline/store";
import styles from "./OfflineBanner.module.css";

/**
 * A slim Gulf-teal strip above the page, shown while the phone is offline and
 * absent otherwise (ADR 0013). It sits in the root layout, takes its own
 * height and says only "Offline"; the ring before the text is decorative CSS.
 * The `role="status"` wrapper is always mounted and empty online (no height),
 * because some screen readers skip a live region inserted with its text.
 */
export function OfflineBanner() {
  const offline = useOffline();
  return (
    <div role="status">
      {offline ? <div className={styles.banner}>Offline</div> : null}
    </div>
  );
}
