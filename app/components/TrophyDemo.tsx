"use client";

import { useState } from "react";
import { TrophyRow } from "@/components/TrophyRow/TrophyRow";
import type { TrophyRowView } from "@/lib/trophies";

/** Showcase only: keeps toggled state locally so the rows stay toggled. */
export function TrophyDemo({ rows }: { rows: TrophyRowView[] }) {
  const [checked, setChecked] = useState(
    () => new Map(rows.map((row) => [row.id, row.checked])),
  );
  return (
    <>
      {rows.map((row) => (
        <TrophyRow
          key={row.id}
          {...row}
          checked={checked.get(row.id) ?? false}
          onToggle={(id, next) =>
            setChecked((current) => new Map(current).set(id, next))
          }
        />
      ))}
    </>
  );
}
