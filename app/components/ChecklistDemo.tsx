"use client";

import { useState } from "react";
import {
  ChecklistRow,
  type ChecklistRowProps,
} from "@/components/ChecklistRow/ChecklistRow";

// Omit applied to each member of the props union, so the spoiler/plain split survives.
type DemoRow = ChecklistRowProps extends infer P
  ? P extends unknown
    ? Omit<P, "action" | "onToggle" | "disabled" | "href">
    : never
  : never;

/** Showcase only: keeps toggled state locally so the rows stay toggled. */
export function ChecklistDemo({ rows }: { rows: DemoRow[] }) {
  const [checked, setChecked] = useState(
    () => new Map(rows.map((row) => [row.id, row.checked])),
  );
  return (
    <>
      {rows.map((row) => (
        <ChecklistRow
          {...row}
          key={row.id}
          checked={checked.get(row.id) ?? false}
          onToggle={(id, next) =>
            setChecked((current) => new Map(current).set(id, next))
          }
        />
      ))}
    </>
  );
}
