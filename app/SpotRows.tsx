import { CategoryHeader } from "@/components/CategoryHeader/CategoryHeader";
import { ChecklistRow } from "@/components/ChecklistRow/ChecklistRow";
import type { SpotRowView, SpotSetGroup } from "@/lib/spots";
import { setItemChecked } from "./actions";

/**
 * One collectible spot's row (ADR 0023): a ChecklistRow whose label is the
 * spot's location, ticked through the same action as an item (the tick is a row
 * in `item_checks` under the spot's id). No chevron: a spot has no detail page.
 * The area tag is the view's, left off where a heading already names the area.
 */
export function SpotRow({ row }: { row: SpotRowView }) {
  return (
    <ChecklistRow
      id={row.id}
      label={row.location}
      checked={row.checked}
      tag={row.area?.name}
      action={setItemChecked}
    />
  );
}

/**
 * One set's spots on an area sheet or in search results: a CategoryHeader
 * naming the set, linked to its page, with done/total, then its SpotRows.
 */
export function SpotSetSection({ group }: { group: SpotSetGroup }) {
  return (
    <section aria-label={group.name}>
      <CategoryHeader
        title={group.name}
        href={group.href}
        done={group.done}
        total={group.total}
      />
      {group.rows.map((row) => (
        <SpotRow key={row.id} row={row} />
      ))}
    </section>
  );
}
