"use client";

import type { ReactNode } from "react";
import { ActionForm } from "@/components/ActionForm/ActionForm";
import { MarkDone } from "@/components/MarkDone/MarkDone";
import { OfflineNote } from "@/components/OfflineNote/OfflineNote";
import { OfflinePreview } from "@/lib/offline/store";
import moreStyles from "../more/page.module.css";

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

/** Showcase only: the /more theme buttons offline, with the real page classes; the current one stays pressed. */
export function OfflineThemeButtons() {
  return (
    <Offline>
      <ActionForm action={async () => {}} className={moreStyles.theme}>
        <span className={moreStyles.themeLabel}>Theme</span>
        <div className={moreStyles.options} role="group" aria-label="Theme">
          {["System", "Light", "Dark"].map((label) => (
            <button
              key={label}
              type="submit"
              className={
                label === "Dark"
                  ? `${moreStyles.option} ${moreStyles.selected}`
                  : moreStyles.option
              }
              aria-pressed={label === "Dark"}
            >
              {label}
            </button>
          ))}
        </div>
      </ActionForm>
    </Offline>
  );
}
