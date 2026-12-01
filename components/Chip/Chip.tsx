import type { ReactNode } from "react";
import type { ChipSpec } from "@/lib/home";
import styles from "./Chip.module.css";

export type ChipVariant = "soon-lost" | "tip" | "countdown";

const VARIANT_CLASS: Record<ChipVariant, string> = {
  "soon-lost": styles.soonLost,
  tip: styles.tip,
  countdown: styles.countdown,
};

export function Chip({
  variant,
  children,
}: {
  variant: ChipVariant;
  children: ReactNode;
}) {
  return (
    <span className={`${styles.chip} ${VARIANT_CLASS[variant]}`}>
      {children}
    </span>
  );
}

/**
 * A row's `chips` slot from its specs. A function, not a component: with no
 * chips it returns `undefined`, so a row that tests its slot (ChecklistRow,
 * TrainingPlaceRow) leaves the line out; an element would always be truthy.
 */
export function chipNodes(chips: ChipSpec[]): ReactNode {
  return chips.length === 0 ? undefined : (
    <>
      {chips.map((chip) => (
        <Chip key={chip.variant} variant={chip.variant}>
          {chip.text}
        </Chip>
      ))}
    </>
  );
}
