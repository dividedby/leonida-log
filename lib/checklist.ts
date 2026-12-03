import {
  CATEGORIES,
  type Category,
  type Character,
  type CuratedData,
  type Source,
} from "./curated";
import {
  areaPath,
  areaTag,
  boundGate,
  closesIn,
  countdownLabel,
  isSetVisible,
  isTickable,
  lockedRow,
  lockedSummary,
  missionTitle,
  nextGate,
  type AreaTag,
  type Countdown,
  type LockedRow,
} from "./gates";
import {
  chipsFor,
  gateChecklist,
  gateProgress,
  safeChecklist,
  type ChecklistRowData,
  type ChipSpec,
} from "./home";

/**
 * View models for the checklist screen and the item detail route. Pages only
 * render them. Titles appear only where ADR 0002 allows: the next gate, the
 * locked row's unlock mission, opened optional missions and visible items.
 */

export interface ChecklistRowView {
  /** Item id or optional mission slug: the key a tick is stored under. */
  id: string;
  title: string;
  checked: boolean;
  /** Empty once ticked: a done row has nothing left to warn about. */
  chips: ChipSpec[];
  href: string;
  /** Past its cutoff and not ticked: it can't be done. */
  disabled: boolean;
  /** The row's area, only while that area is visible. */
  area?: AreaTag;
}

export interface ChecklistSection {
  key: string;
  title: string;
  done: number;
  total: number;
  rows: ChecklistRowView[];
}

export interface ChecklistView {
  header: { eyebrow?: string; title: string; subtitle: string };
  sections: ChecklistSection[];
  locked: LockedRow | null;
  /** The next gate's lost entries, while it is still ahead. */
  lost: { label: string; entries: string[] } | null;
}

export function rowView(
  data: CuratedData,
  current: string,
  row: ChecklistRowData,
  checked: ReadonlySet<string>,
  disabled = false,
): ChecklistRowView {
  const isChecked = checked.has(row.id);
  const area =
    row.area === undefined ? undefined : areaTag(data, current, row.area);
  return {
    id: row.id,
    title: row.title,
    checked: isChecked,
    chips: isChecked ? [] : chipsFor(row.closes),
    href: `/checklist/item/${row.id}`,
    disabled,
    ...(area && { area }),
  };
}

export function section(
  key: string,
  title: string,
  rows: ChecklistRowView[],
): ChecklistSection {
  return {
    key,
    title,
    done: rows.filter((r) => r.checked).length,
    total: rows.length,
    rows,
  };
}

/** The section with only the rows `keep` accepts, counts recomputed. */
export function filterSection(
  s: ChecklistSection,
  keep: (row: ChecklistRowView) => boolean,
): ChecklistSection {
  return section(s.key, s.title, s.rows.filter(keep));
}

/** An unticked row past its cutoff can't be done; a ticked one stays put so it can be unticked. */
export function isGone(
  row: ChecklistRowData,
  checked: ReadonlySet<string>,
): boolean {
  return row.closes.state === "closed" && !checked.has(row.id);
}

export type RowGroup = Category | "optional";

/**
 * Rows in the checklist's section order: one section per category that has
 * item rows (CATEGORIES order), then the optional missions; empty ones are
 * left out. `keyOf` names each section's key, so a view keeps its own format.
 */
export function groupRows(
  rows: ChecklistRowData[],
  toView: (row: ChecklistRowData) => ChecklistRowView,
  keyOf: (group: RowGroup) => string,
): { group: RowGroup; section: ChecklistSection }[] {
  const out: { group: RowGroup; section: ChecklistSection }[] = [];
  const add = (group: RowGroup, title: string, inGroup: ChecklistRowData[]) => {
    if (inGroup.length === 0) return;
    out.push({
      group,
      section: section(keyOf(group), title, inGroup.map(toView)),
    });
  };
  for (const category of CATEGORIES) {
    add(
      category,
      category,
      rows.filter((r) => r.kind === "item" && r.category === category),
    );
  }
  add(
    "optional",
    "Optional missions",
    rows.filter((r) => r.kind === "optional"),
  );
  return out;
}

export function checklistView(
  data: CuratedData,
  current: string,
  checked: Set<string>,
): ChecklistView {
  // nextGate throws on an unknown or optional slug.
  const gate = nextGate(data, current);
  const sections: ChecklistSection[] = [];
  let header: ChecklistView["header"] = {
    title: "Before you move on",
    subtitle: "No more points of no return.",
  };
  let locked: ChecklistView["locked"] = null;
  let lost: ChecklistView["lost"] = null;
  const gone: ChecklistRowView[] = [];

  if (gate) {
    const rows = gateChecklist(data, gate, current);
    const { done, total } = gateProgress(rows, checked);
    header = {
      eyebrow: "Before you move on",
      title: missionTitle(data, gate.mission),
      subtitle: `${done} of ${total} done`,
    };

    const live = rows.filter((r) => !isGone(r, checked));
    gone.push(
      ...rows
        .filter((r) => isGone(r, checked))
        .map((r) => rowView(data, current, r, checked, true)),
    );

    sections.push(
      ...groupRows(
        live,
        (r) => rowView(data, current, r, checked),
        (category) =>
          category === "optional" ? "optional" : `category-${category}`,
      ).map((g) => g.section),
    );

    locked = lockedRow(data, lockedSummary(data, gate, current));

    const closes = closesIn(data, current, gate.mission);
    const label = countdownLabel(closes);
    if (label !== null) lost = { label, entries: gate.lost };
  }

  const safe = safeChecklist(data, current);
  if (safe.length > 0) {
    sections.push(
      section(
        "safe",
        "Safe to leave",
        safe.map((r) => rowView(data, current, r, checked)),
      ),
    );
  }
  if (gone.length > 0) {
    sections.push(section("gone", "No longer available", gone));
  }

  return { header, sections, locked, lost };
}

/** A collectible set an entry relates to, with a page to link (ADR 0023). */
export interface RelatedCollection {
  id: string;
  name: string;
}

export type ItemDetail =
  | {
      kind: "item";
      title: string;
      /** Other names for the item, shown as "Also called" (ADR 0020); absent when it has none. */
      aliases?: string[];
      category: Category;
      howTo: string;
      location?: string;
      /** The related sets that show now and list spots, in the entry's order; absent when none does. */
      collections?: RelatedCollection[];
      /** The item's area, only while that area is visible. */
      area?: AreaTag;
      /** `area` and its ancestors, finest first up to the county; only while every level is visible. */
      path?: AreaTag[];
      sources: { title: string; url: string }[];
      closes: Countdown;
    }
  | {
      kind: "optional";
      title: string;
      /** Other names for the mission, shown as "Also called" (ADR 0020); absent when it has none. */
      aliases?: string[];
      note?: string;
      character: Character;
      /** The related sets that show now and list spots, in the entry's order; absent when none does. */
      collections?: RelatedCollection[];
      /** The optional mission's area, only while that area is visible. */
      area?: AreaTag;
      /** `area` and its ancestors, finest first up to the county; only while every level is visible. */
      path?: AreaTag[];
      sources: { title: string; url: string }[];
      closes: Countdown;
    };

/** Lowercase, apostrophes dropped, every other run of characters one "-": titles and links compare alike. */
function slugified(text: string): string {
  return text
    .toLowerCase()
    .replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, "-");
}

/**
 * Source titles and links come from outside and can name a mission the item's
 * own text may not ("IGN: Feng Shui walkthrough"). A source that names a main
 * mission after `current`, or an optional mission that hasn't opened yet, is
 * withheld; the entry's own gate may be named, as in its text (ADR 0002). An
 * optional's own detail only exists once it has opened, so it may name itself.
 */
export function safeSources(
  data: CuratedData,
  current: string,
  ownGate: string | null,
  list: Source[],
): { title: string; url: string }[] {
  const currentOrder =
    data.missions.find((m) => m.slug === current)?.order ?? Infinity;
  const later = data.missions.filter(
    (m) => m.order > currentOrder && m.slug !== ownGate,
  );
  // A slug can differ from the slugified title (it spells an older title), so
  // match both; slugs only as whole "-" separated words.
  const unopened = data.optionalMissions.filter(
    (o) => o.opensOrder > currentOrder,
  );
  const named = [...later, ...unopened];
  const titles = named.map((m) => slugified(m.title));
  const slugs = named.map((m) => `-${m.slug}-`);
  return list
    .filter(({ title, url }) => {
      const text = `${slugified(title)} ${slugified(url)}`;
      const words = `-${text.replaceAll(" ", "-")}-`;
      return (
        !titles.some((name) => text.includes(name)) &&
        !slugs.some((slug) => words.includes(slug))
      );
    })
    .map(({ title, url }) => ({ title, url }));
}

/**
 * The sets in `ids` that have a page now: visible at `current` and listing at
 * least one spot. Any other is left out silently, so a set's name never shows
 * before its gate (ADR 0002).
 */
function relatedCollections(
  data: CuratedData,
  current: string,
  ids: readonly string[] | undefined,
): RelatedCollection[] {
  return (ids ?? []).flatMap((id) => {
    const set = data.collectibles.find((s) => s.id === id);
    return set !== undefined &&
      (set.spots?.length ?? 0) > 0 &&
      isSetVisible(data, set, current)
      ? [{ id: set.id, name: set.name }]
      : [];
  });
}

/**
 * The detail sheet for a visible item or an opened optional mission; null for
 * anything hidden or unknown, so the route can't reach content past the
 * current mission. Curated fields only: no research background, no scraped data.
 */
export function itemDetail(
  data: CuratedData,
  id: string,
  current: string,
): ItemDetail | null {
  if (!isTickable(data, id, current)) return null;

  const tagOf = (slug: string | undefined) =>
    slug === undefined ? undefined : areaTag(data, current, slug);
  const pathOf = (slug: string | undefined) =>
    slug === undefined ? undefined : areaPath(data, current, slug);

  const item = data.items.find((i) => i.id === id);
  if (item) {
    const area = tagOf(item.area);
    const path = pathOf(item.area);
    const collections = relatedCollections(data, current, item.collections);
    return {
      kind: "item",
      title: item.title,
      ...(item.aliases && { aliases: item.aliases }),
      category: item.category,
      howTo: item.how_to,
      ...(item.location !== undefined && { location: item.location }),
      ...(collections.length > 0 && { collections }),
      ...(area && { area }),
      ...(path && { path }),
      sources: safeSources(data, current, item.before_gate, item.sources),
      closes: closesIn(data, current, item.lost_at_mission ?? "never"),
    };
  }
  const optional = data.optionalMissions.find((o) => o.slug === id);
  if (!optional) return null;
  const area = tagOf(optional.area);
  const path = pathOf(optional.area);
  const collections = relatedCollections(data, current, optional.collections);
  return {
    kind: "optional",
    title: optional.title,
    ...(optional.aliases && { aliases: optional.aliases }),
    ...(optional.note !== undefined && { note: optional.note }),
    character: optional.character,
    ...(collections.length > 0 && { collections }),
    ...(area && { area }),
    ...(path && { path }),
    sources: safeSources(
      data,
      current,
      boundGate(data, optional)?.mission ?? null,
      optional.sources,
    ),
    closes: closesIn(data, current, optional.closesAt),
  };
}
