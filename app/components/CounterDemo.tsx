"use client";

import { CounterRow } from "@/components/CounterRow/CounterRow";
import type { CounterRowView } from "@/lib/collections";

/** Showcase only: counter rows whose forms do nothing (a client file, since a server page can't pass a function down). */
export function CounterDemo({ rows }: { rows: CounterRowView[] }) {
  return (
    <>
      {rows.map((row) => (
        <CounterRow key={row.id} {...row} action={async () => {}} />
      ))}
    </>
  );
}
