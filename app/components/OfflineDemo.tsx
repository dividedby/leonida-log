"use client";

import type { ReactNode } from "react";
import { MarkDone } from "@/components/MarkDone/MarkDone";
import { OfflineNote } from "@/components/OfflineNote/OfflineNote";
import { OfflinePreview } from "@/lib/offline/store";

/** Showcase only: shows its children as the phone sees them with no signal. */
export function Offline({ children }: { children: ReactNode }) {
  return <OfflinePreview offline>{children}</OfflinePreview>;
}

/** Showcase only: Mark mission done and Home's note, offline, with a no-op action. */
export function OfflineMarkDone() {
  return (
    <Offline>
      <MarkDone
        control={{ mode: "advance", from: 1 }}
        returnTo="/"
        action={async () => {}}
      />
      <OfflineNote />
    </Offline>
  );
}
