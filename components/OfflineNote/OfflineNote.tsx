"use client";

import { useOffline } from "@/lib/offline/store";
import styles from "./OfflineNote.module.css";

/** Home's one-line note under Mark mission done; shown only while offline (ADR 0013). */
export function OfflineNote() {
  if (!useOffline()) return null;
  return (
    <p className={styles.note}>
      Ticks and Mark mission done come back when you&apos;re online.
    </p>
  );
}
