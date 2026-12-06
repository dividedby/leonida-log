import {
  isDiscoveryKind,
  PLACES_KIND_ORDER,
  type CuratedData,
  type Poi,
  type PoiKind,
  type ShopSubtype,
} from "./curated";
import type { SpoilerMode } from "./db/schema";
import {
  areaTag,
  closesIn,
  isPoiVisible,
  lockedRow,
  trainingLocked,
  type AreaTag,
  type LockedRow,
} from "./gates";
import { chipsFor, type ChipSpec } from "./home";
import { placedSet } from "./map";

/**
 * View model for the Places screen (ADR 0018). Pages only render it. A POI
 * shows once its visible_after_mission is reached and its area is visible; a
 * hidden one is only a count in its section's LockedRow, never its name,
 * description, id, area or found mark. Found marks are the stored ones, by POI
 * id: hidden POIs', service POIs' and orphan ids' are ignored. A closed POI
 * (past its lost_at_mission) keeps its row and loses its chips, so rows plus
 * locked always make the section.
 */

const SECTION_TITLES: Record<PoiKind, string> = {
  landmark: "Landmarks",
  "easter-egg": "Easter eggs",
  viewpoint: "Viewpoints",
  training: "Training",
  shop: "Shops",
  safehouse: "Safehouses",
  service: "Services",
  activity: "Activities",
};

const SUBTYPE_LABELS: Record<ShopSubtype, string> = {
  clothing: "Clothing",
  weapons: "Weapons",
  "vehicle-mods": "Vehicle mods",
  other: "Other",
};

/** What an unfound easter egg is called to a screen reader until it is revealed or found. */
export const SPOILERED_NAME = "Easter egg";

export interface PlaceRowView {
  id: string;
  name: string;
  kind: PoiKind;
  /** Present only when the POI's area is visible, which a visible POI's always is. */
  area?: AreaTag;
  /** One line in the app's own words; the spoiler bar's contents on an easter egg. */
  description?: string;
  /** A shop's subtype, or a training place's stats; then the fee, if any. */
  detail?: string;
  /** Countdown and "Soon lost" while the POI is open; none once it is closed or when it never closes. */
  chips: ChipSpec[];
  /** Discovery kinds only: the stored mark. */
  found?: boolean;
  /** Discovery kinds only: an unfound easter egg while spoiler mode is `safe`. */
  spoilered?: boolean;
  /**
   * Discovery kinds only: the found checkbox's accessible name, "Easter egg"
   * while `spoilered` and the POI's name otherwise.
   */
  accessibleName?: string;
}

export interface PlacesSection {
  kind: PoiKind;
  title: string;
  rows: PlaceRowView[];
  /** Discovery kinds only: found rows among the visible ones. */
  found?: number;
  /** The section's visible POIs only: never a count that includes hidden ones. */
  visible: number;
  /** "N more unlock after {mission}": the section's hidden POIs. */
  locked: LockedRow | null;
}

export interface PlacesView {
  /** "N of M found": visible discovery POIs only, so the total shows only once every one is visible. */
  header: { found: number; visible: number };
  sections: PlacesSection[];
}

/** The page's and More's subtitle; none while no discovery POI is visible (no locked count outside a LockedRow). */
export function placesFoundLabel(
  header: PlacesView["header"],
): string | undefined {
  return header.visible > 0
    ? `${header.found} of ${header.visible} found`
    : undefined;
}

function detailOf(poi: Poi): string {
  const lead =
    poi.kind === "shop" && poi.subtype !== undefined
      ? SUBTYPE_LABELS[poi.subtype]
      : poi.kind === "training"
        ? (poi.stats ?? []).join(", ")
        : "";
  return [lead, poi.fee ?? ""].filter((part) => part !== "").join(" · ");
}

/** One POI's row as the Places screen shows it: the kind is its section's heading. */
function placeRow(
  data: CuratedData,
  current: string,
  poi: Poi,
  visits: ReadonlySet<string>,
  spoilerMode: SpoilerMode,
): PlaceRowView {
  const area = areaTag(data, current, poi.area);
  const detail = detailOf(poi);
  const row: PlaceRowView = {
    id: poi.id,
    name: poi.name,
    kind: poi.kind,
    ...(area === undefined ? {} : { area }),
    ...(poi.description === undefined ? {} : { description: poi.description }),
    ...(detail === "" ? {} : { detail }),
    chips: chipsFor(closesIn(data, current, poi.lost_at_mission ?? "never")),
  };
  if (!isDiscoveryKind(poi.kind)) return row;
  const found = visits.has(poi.id);
  const spoilered =
    poi.kind === "easter-egg" && !found && spoilerMode === "safe";
  return {
    ...row,
    found,
    spoilered,
    accessibleName: spoilered ? SPOILERED_NAME : poi.name,
  };
}

/**
 * The Places screen at `current`. `visits` may hold any ids (the repository's
 * poiVisits()); only visible discovery POIs read it. Throws on an unknown or
 * optional current mission. `spoilerMode` is `safe` in v6 (there is no control
 * for `open`).
 */
export function placesView(
  data: CuratedData,
  current: string,
  visits: ReadonlySet<string>,
  spoilerMode: SpoilerMode = "safe",
): PlacesView {
  const sections: PlacesSection[] = [];
  let found = 0;
  let visible = 0;

  for (const kind of PLACES_KIND_ORDER) {
    const ofKind = data.pois.filter((p) => p.kind === kind);
    const rows = ofKind
      .filter((p) => isPoiVisible(data, p, current))
      .map((p) => placeRow(data, current, p, visits, spoilerMode));
    const locked = lockedRow(data, trainingLocked(data, ofKind, current));
    if (rows.length === 0 && locked === null) continue;

    const section: PlacesSection = {
      kind,
      title: SECTION_TITLES[kind],
      rows,
      visible: rows.length,
      locked,
    };
    if (isDiscoveryKind(kind)) {
      section.found = rows.filter((r) => r.found).length;
      found += section.found;
      visible += rows.length;
    }
    sections.push(section);
  }

  return { header: { found, visible }, sections };
}

const KIND_LABELS: Record<PoiKind, string> = {
  landmark: "Landmark",
  "easter-egg": "Easter egg",
  viewpoint: "Viewpoint",
  training: "Training",
  shop: "Shop",
  safehouse: "Safehouse",
  service: "Service",
  activity: "Activity",
};

/**
 * A POI's row for search results (ADR 0020): the Places row with the kind first
 * on the detail line ("Training · Strength · Free", "Landmark"), since results
 * have no kind heading, and the area tag kept. As on the area sheet, only an
 * unfound easter egg keeps its description (the spoiler bar's contents).
 */
export function searchPlaceRow(
  data: CuratedData,
  current: string,
  poi: Poi,
  visits: ReadonlySet<string>,
  spoilerMode: SpoilerMode = "safe",
): PlaceRowView {
  const { description, detail, ...row } = placeRow(
    data,
    current,
    poi,
    visits,
    spoilerMode,
  );
  return {
    ...row,
    ...(row.spoilered && description !== undefined ? { description } : {}),
    detail: [KIND_LABELS[poi.kind], detail ?? ""]
      .filter((part) => part !== "")
      .join(" · "),
  };
}

/** The area sheet's row order: service kinds, then discovery kinds. */
const AREA_SHEET_KIND_ORDER: readonly PoiKind[] = [
  ...PLACES_KIND_ORDER.filter((k) => !isDiscoveryKind(k)),
  ...PLACES_KIND_ORDER.filter(isDiscoveryKind),
];

export interface AreaPlacesView {
  /** Found discovery POIs among the visible rows. */
  found: number;
  /** Every visible POI in scope, services included. */
  total: number;
  /**
   * The section's rows: no description but an unfound easter egg's (the spoiler
   * bar's contents), "Kind · detail", and no area tag for the sheet's own area.
   */
  rows: PlaceRowView[];
}

/**
 * The Places section of one area's sheet (ADR 0018): the visible POIs in the
 * sheet's placed set (the area and its districts, as for its checklist rows),
 * services before discovery kinds. Null when none is visible, so the section is
 * left out and says nothing of hidden POIs; there is no LockedRow or hidden
 * count here. `visits` may hold any ids; only visible discovery POIs read it.
 */
export function areaPlacesView(
  data: CuratedData,
  current: string,
  areaSlug: string,
  visits: ReadonlySet<string>,
  spoilerMode: SpoilerMode = "safe",
): AreaPlacesView | null {
  const area = data.areas.find((a) => a.slug === areaSlug);
  if (!area) return null;
  const placed = placedSet(data, area);

  const rows = AREA_SHEET_KIND_ORDER.flatMap((kind) =>
    data.pois
      .filter(
        (p) =>
          p.kind === kind &&
          placed.has(p.area) &&
          isPoiVisible(data, p, current),
      )
      .map((p): PlaceRowView => {
        const {
          area: tag,
          description,
          detail,
          ...row
        } = placeRow(data, current, p, visits, spoilerMode);
        return {
          ...row,
          ...(tag === undefined || tag.slug === areaSlug ? {} : { area: tag }),
          ...(row.spoilered && description !== undefined
            ? { description }
            : {}),
          detail: [KIND_LABELS[kind], detail ?? ""]
            .filter((part) => part !== "")
            .join(" · "),
        };
      }),
  );
  if (rows.length === 0) return null;
  return {
    found: rows.filter((r) => r.found).length,
    total: rows.length,
    rows,
  };
}

/** An id is a slug; the cap only keeps a forged field from being absurd. */
const MAX_ID_LENGTH = 100;

/**
 * The FormData the found checkbox (ChecklistRow) submits: `id` and `checked`
 * ("true" or "false"), the target state, not a toggle, so a double tap can't
 * drift. Null unless both are exactly valid. Whether the id is a visible
 * discovery POI is the action's and the repository's check.
 */
export function parsePoiFoundInput(
  formData: FormData,
): { id: string; found: boolean } | null {
  const id = formData.get("id");
  const checked = formData.get("checked");
  if (typeof id !== "string" || id === "" || id.length > MAX_ID_LENGTH) {
    return null;
  }
  if (checked !== "true" && checked !== "false") return null;
  return { id, found: checked === "true" };
}
