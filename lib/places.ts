import {
  DISCOVERY_KINDS,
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
const SPOILERED_NAME = "Easter egg";

const isDiscovery = (kind: PoiKind): boolean =>
  (DISCOVERY_KINDS as readonly string[]).includes(kind);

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
  if (!isDiscovery(poi.kind)) return row;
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

    if (isDiscovery(kind)) {
      const done = rows.filter((r) => r.found).length;
      found += done;
      visible += rows.length;
      sections.push({
        kind,
        title: SECTION_TITLES[kind],
        rows,
        found: done,
        visible: rows.length,
        locked,
      });
    } else {
      sections.push({
        kind,
        title: SECTION_TITLES[kind],
        rows,
        visible: rows.length,
        locked,
      });
    }
  }

  return { header: { found, visible }, sections };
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
