import {
  isDiscoveryKind,
  type Area,
  type CollectibleSet,
  type CollectibleSpot,
  type CuratedData,
  type Gate,
  type Item,
  type Mission,
  type OptionalMission,
  type Trophy,
} from "./curated";

/**
 * Spoiler gating. Pure functions over CuratedData; the only gate input is the
 * current mission (the one the user is on: reached, not completed).
 *
 * The current mission is always a main mission; optional missions never enter
 * the picker or the order.
 *
 * Naming rules (ADR 0002): nothing here returns a mission title, except
 * missionsInChapter (the picker's opened chapter, which also carries each
 * mission's description and group position, never a group slug, ADR 0022).
 * Callers look titles up with
 * missionTitle() and may show only
 *  - the current mission and earlier ones,
 *  - the next gate's mission (ExitSign),
 *  - a locked summary's unlockMission (LockedRow, always a main mission),
 *  - every mission in the chapter the user opens in the picker,
 *  - an optional mission's own title, from its opens_after anchor on
 *    (gateOptionals and safeToLeave only return opened ones).
 * Cutoffs are shown as a countdown (closesIn, countdownLabel), never by name.
 * Areas (ADR 0010) follow the same pattern: an area's name comes only from
 * areaName(), and only from the area's visible_after_mission on
 * (isAreaVisible). Area slugs, like all slugs, are never rendered.
 * Slugs are internal ids and must not be rendered.
 */

const orderIndexes = new WeakMap<CuratedData, Map<string, number>>();

function orderOf(data: CuratedData, mission: string): number {
  let index = orderIndexes.get(data);
  if (!index) {
    index = new Map(data.missions.map((m) => [m.slug, m.order]));
    orderIndexes.set(data, index);
  }
  const order = index.get(mission);
  if (order === undefined) {
    const optional = data.optionalMissions.some((o) => o.slug === mission);
    throw new Error(
      optional
        ? `"${mission}" is an optional mission, not a main mission`
        : `Unknown mission "${mission}"`,
    );
  }
  return order;
}

// Curated data is never mutated after loading, so an index built once per data
// object can't go stale. First slug wins, as `find` did.
const areaIndexes = new WeakMap<CuratedData, Map<string, Area>>();

function areaIndex(data: CuratedData): Map<string, Area> {
  let index = areaIndexes.get(data);
  if (!index) {
    index = new Map();
    for (const a of data.areas) if (!index.has(a.slug)) index.set(a.slug, a);
    areaIndexes.set(data, index);
  }
  return index;
}

/** An item shows once the user has reached its visible_after_mission. */
export function isVisible(
  data: CuratedData,
  item: Item,
  current: string,
): boolean {
  return orderOf(data, item.visible_after_mission) <= orderOf(data, current);
}

/**
 * A main mission may be searched and named in results once the user has
 * reached it: it is the current mission or an earlier one (ADR 0020, amended
 * 2026-12-04). A later one never is, even in the opened chapter or the same
 * parallel group.
 */
export function isMissionReached(
  data: CuratedData,
  mission: Mission,
  current: string,
): boolean {
  return mission.order <= orderOf(data, current);
}

/**
 * The first gate not yet passed. A gate you are standing on is not passed
 * until you move on from it. Null after the last gate.
 */
export function nextGate(data: CuratedData, current: string): Gate | null {
  const currentOrder = orderOf(data, current);
  return data.gates.find((g) => g.order >= currentOrder) ?? null;
}

/** The main mission after `current`; null on the last one. */
export function nextMission(data: CuratedData, current: string): string | null {
  const order = orderOf(data, current);
  return data.missions.find((m) => m.order === order + 1)?.slug ?? null;
}

/** The gate whose mission is `current` (standing on a point of no return), else null. */
export function gateAt(data: CuratedData, current: string): Gate | null {
  orderOf(data, current);
  return data.gates.find((g) => g.mission === current) ?? null;
}

export type Countdown =
  | { state: "open"; missions: number }
  | { state: "closed" }
  | { state: "never" };

/**
 * How far off a cutoff is. `current` is reached, not completed, so standing on
 * the closing mission counts as closed. `closesAt` is a main mission slug or
 * "never"; it works for an item's lost_at_mission and a gate's mission too.
 */
export function closesIn(
  data: CuratedData,
  current: string,
  closesAt: string,
): Countdown {
  const currentOrder = orderOf(data, current);
  if (closesAt === "never") return { state: "never" };
  const missions = orderOf(data, closesAt) - currentOrder;
  return missions >= 1 ? { state: "open", missions } : { state: "closed" };
}

/** UI copy for a countdown; null when there is nothing to show. Names no mission. */
export function countdownLabel(countdown: Countdown): string | null {
  if (countdown.state !== "open") return null;
  return countdown.missions === 1
    ? "Do this before your next story mission"
    : `Closes in ${countdown.missions} missions`;
}

/** The first gate at or after an optional's closing mission; null for "never". */
export function boundGate(
  data: CuratedData,
  optional: OptionalMission,
): Gate | null {
  if (optional.closesOrder === null) return null;
  const closes = optional.closesOrder;
  return data.gates.find((g) => g.order >= closes) ?? null;
}

export interface GateOptional {
  mission: OptionalMission;
  countdown: Extract<Countdown, { state: "open" }>;
}

/**
 * Optional missions to finish before `gate`: opened (the user reached their
 * anchor) and not yet closed, most urgent first.
 */
export function gateOptionals(
  data: CuratedData,
  gate: Gate,
  current: string,
): GateOptional[] {
  const currentOrder = orderOf(data, current);
  const rows: GateOptional[] = [];
  for (const mission of data.optionalMissions) {
    if (boundGate(data, mission)?.mission !== gate.mission) continue;
    if (mission.opensOrder > currentOrder) continue;
    const countdown = closesIn(data, current, mission.closesAt);
    if (countdown.state === "open") rows.push({ mission, countdown });
  }
  return rows.sort((a, b) => a.countdown.missions - b.countdown.missions);
}

/** Opened optional missions that stay available after the story. */
export function safeToLeave(
  data: CuratedData,
  current: string,
): OptionalMission[] {
  const currentOrder = orderOf(data, current);
  return data.optionalMissions.filter(
    (o) => o.closesAt === "never" && o.opensOrder <= currentOrder,
  );
}

export interface LockedSummary {
  count: number;
  /** The earliest mission that unlocks one of the locked items; null when none are locked. */
  unlockMission: string | null;
}

/**
 * Hidden items and unopened optional missions for a gate. Content stays
 * hidden; only the count and unlock mission (always a main mission: an
 * optional's anchor) show.
 */
export function lockedSummary(
  data: CuratedData,
  gate: Gate,
  current: string,
): LockedSummary {
  const currentOrder = orderOf(data, current);
  let count = 0;
  let unlockOrder = Infinity;
  let unlockMission: string | null = null;
  for (const item of data.items) {
    if (item.before_gate !== gate.mission) continue;
    const visibleOrder = orderOf(data, item.visible_after_mission);
    if (visibleOrder <= currentOrder) continue;
    count++;
    if (visibleOrder < unlockOrder) {
      unlockOrder = visibleOrder;
      unlockMission = item.visible_after_mission;
    }
  }
  for (const optional of data.optionalMissions) {
    if (boundGate(data, optional)?.mission !== gate.mission) continue;
    if (optional.opensOrder <= currentOrder) continue;
    count++;
    if (optional.opensOrder < unlockOrder) {
      unlockOrder = optional.opensOrder;
      unlockMission = optional.opensAnchor;
    }
  }
  return { count, unlockMission };
}

export interface PickerMission {
  slug: string;
  /** Global order. */
  order: number;
  /** 1-based number inside the chapter. */
  number: number;
  /** Shown in the picker once the user opens the chapter (ADR 0002, 2026-12-02). */
  title: string;
  /** The confirm-card line; the picker shows it for the selected mission only (ADR 0022). */
  description: string | null;
  /** Where the mission sits in a run of missions playable in either order; never the group's slug (ADR 0022). */
  group: { first: boolean; last: boolean } | null;
}

/**
 * A chapter's missions with number, title, description and group position, for
 * the picker's opened chapter only.
 */
export function missionsInChapter(
  data: CuratedData,
  chapter: string,
): PickerMission[] {
  if (!data.chapters.some((c) => c.slug === chapter)) {
    throw new Error(`Unknown chapter "${chapter}"`);
  }
  const inChapter = data.missions.filter((m) => m.chapter === chapter);
  return inChapter.map((m, i) => ({
    slug: m.slug,
    order: m.order,
    number: m.chapterOrder,
    title: m.title,
    description: m.description,
    group:
      m.parallelGroup === null
        ? null
        : {
            first: inChapter[i - 1]?.parallelGroup !== m.parallelGroup,
            last: inChapter[i + 1]?.parallelGroup !== m.parallelGroup,
          },
  }));
}

export function missionTitle(data: CuratedData, mission: string): string {
  const found = data.missions.find((m) => m.slug === mission);
  if (!found) throw new Error(`Unknown mission "${mission}"`);
  return found.title;
}

/** A LockedRow: the hidden count and its unlock mission's title, never a hidden entry's text. */
export interface LockedRow {
  count: number;
  unlockTitle: string;
}

/** The LockedRow for a summary; null when nothing is locked. */
export function lockedRow(
  data: CuratedData,
  summary: LockedSummary,
): LockedRow | null {
  if (summary.count === 0 || summary.unlockMission === null) return null;
  return {
    count: summary.count,
    unlockTitle: missionTitle(data, summary.unlockMission),
  };
}

/** An area shows (and may be named) once the user has reached its visible_after_mission. */
export function isAreaVisible(
  data: CuratedData,
  area: Area,
  current: string,
): boolean {
  return orderOf(data, area.visible_after_mission) <= orderOf(data, current);
}

export function areaName(data: CuratedData, area: string): string {
  const found = data.areas.find((a) => a.slug === area);
  if (!found) throw new Error(`Unknown area "${area}"`);
  return found.name;
}

export interface AreaTag {
  slug: string;
  name: string;
}

/**
 * The area a row may show: its slug and name, or undefined when the area is
 * unknown or not yet visible. The one place a row's area name is resolved, so
 * a hidden area can't be named even if data placed a row in it.
 */
export function areaTag(
  data: CuratedData,
  current: string,
  slug: string,
): AreaTag | undefined {
  const area = data.areas.find((a) => a.slug === slug);
  if (!area || !isAreaVisible(data, area, current)) return undefined;
  return { slug: area.slug, name: area.name };
}

/**
 * An area and its ancestors, finest first (district, region, county), or
 * undefined when any level is unknown or not yet visible, so a path never
 * names a hidden level.
 */
export function areaPath(
  data: CuratedData,
  current: string,
  slug: string,
): AreaTag[] | undefined {
  const path: AreaTag[] = [];
  let next: string | undefined = slug;
  while (next !== undefined) {
    const at: string = next;
    const tag = areaTag(data, current, at);
    if (!tag) return undefined;
    path.push(tag);
    next = data.areas.find((a) => a.slug === at)?.parent;
  }
  return path;
}

export interface PickerChapter {
  slug: string;
  order: number;
  /** Null until the chapter is reached; the UI then shows "Chapter N". */
  name: string | null;
}

/** All chapters; a chapter's name shows only up to the current mission's chapter. */
export function pickerChapters(
  data: CuratedData,
  current: string | null,
): PickerChapter[] {
  let reached = 0;
  if (current !== null) {
    const order = orderOf(data, current);
    const mission = data.missions.find((m) => m.order === order);
    reached =
      data.chapters.find((c) => c.slug === mission?.chapter)?.order ?? 0;
  }
  return data.chapters.map((c) => ({
    slug: c.slug,
    order: c.order,
    name: c.order <= reached ? c.title : null,
  }));
}

/** What a training rule, place or challenge carries for gating (ADR 0012). */
export interface TrainingGate {
  visible_after_mission: string;
  area?: string;
}

/**
 * A training entry shows once the user has reached its visible_after_mission
 * and its area, if set, is visible. An unknown area is hidden.
 */
export function isTrainingVisible(
  data: CuratedData,
  entry: TrainingGate,
  current: string,
): boolean {
  if (orderOf(data, entry.visible_after_mission) > orderOf(data, current)) {
    return false;
  }
  if (entry.area === undefined) return true;
  const area = areaIndex(data).get(entry.area);
  return area !== undefined && isAreaVisible(data, area, current);
}

/**
 * The hidden entries of one training section. Only the count and the unlock
 * mission (a main mission slug) show. An entry unlocks at the later of its own
 * mission and its area's; the summary names the earliest of those.
 */
export function trainingLocked(
  data: CuratedData,
  entries: TrainingGate[],
  current: string,
): LockedSummary {
  let count = 0;
  let unlockOrder = Infinity;
  let unlockMission: string | null = null;
  for (const entry of entries) {
    if (isTrainingVisible(data, entry, current)) continue;
    count++;
    const areaMission = data.areas.find(
      (a) => a.slug === entry.area,
    )?.visible_after_mission;
    let mission = entry.visible_after_mission;
    if (areaMission && orderOf(data, areaMission) > orderOf(data, mission)) {
      mission = areaMission;
    }
    if (orderOf(data, mission) < unlockOrder) {
      unlockOrder = orderOf(data, mission);
      unlockMission = mission;
    }
  }
  return { count, unlockMission };
}

/** A trophy shows once the user has reached its visible_after_mission (ADR 0014). */
export function isTrophyVisible(
  data: CuratedData,
  trophy: Pick<Trophy, "visible_after_mission">,
  current: string,
): boolean {
  return orderOf(data, trophy.visible_after_mission) <= orderOf(data, current);
}

/**
 * The hidden trophies among `trophies` (a section's, or all of them): only the
 * count and the earliest unlock mission (a main mission slug) show.
 */
export function trophiesLocked(
  data: CuratedData,
  trophies: Pick<Trophy, "visible_after_mission">[],
  current: string,
): LockedSummary {
  return trainingLocked(data, trophies, current);
}

/**
 * A collectible set shows once the user has reached its visible_after_mission
 * and its area, if set, is visible (ADR 0016): the TrainingGate rule.
 */
export function isSetVisible(
  data: CuratedData,
  set: TrainingGate,
  current: string,
): boolean {
  return isTrainingVisible(data, set, current);
}

/**
 * Whether the user may write a count for set `id` at `current`: the set is
 * visible. A hidden, unknown, item, trophy or mission id is not, so a forged
 * form can't reach a set past the current mission. Sets are never tickable:
 * isTickable stays false for their ids. A complete set (ADR 0023) is counted
 * from its spots; the action rejects it.
 */
export function isSetCountable(
  data: CuratedData,
  id: string,
  current: string,
): boolean {
  const set = data.collectibles.find((s) => s.id === id);
  return set !== undefined && isSetVisible(data, set, current);
}

/**
 * A collectible spot's gate (ADR 0023): visible when its set is visible, its
 * own visible_after_mission is reached and its area is visible. The set's
 * rule is the TrainingGate one, the spot's own is the same rule over the
 * spot's mission and area, so a spot is never visible before either.
 */
function isSpotShown(
  data: CuratedData,
  set: CollectibleSet,
  spot: CollectibleSpot,
  current: string,
): boolean {
  return (
    isSetVisible(data, set, current) && isTrainingVisible(data, spot, current)
  );
}

/** A set's visible spots in file order; none while the set itself is hidden. */
export function visibleSpots(
  data: CuratedData,
  set: CollectibleSet,
  current: string,
): CollectibleSpot[] {
  if (!isSetVisible(data, set, current)) return [];
  return (set.spots ?? []).filter((p) => isTrainingVisible(data, p, current));
}

/**
 * Whether spot `spotId` shows at `current`: its set is visible, its
 * visible_after_mission is reached and its area is visible. An unknown id, or
 * the id of anything but a spot, is not.
 */
export function isSpotVisible(
  data: CuratedData,
  current: string,
  spotId: string,
): boolean {
  for (const set of data.collectibles) {
    const spot = set.spots?.find((p) => p.id === spotId);
    if (spot) return isSpotShown(data, set, spot, current);
  }
  return false;
}

/**
 * The hidden spots of a visible set, for its page's LockedRow: only the count
 * and the earliest unlock mission's title show, never a hidden spot's text or
 * area. Null while the set is hidden (its group's LockedRow counts it, not its
 * spots) or when no spot is hidden.
 */
export function lockedSpots(
  data: CuratedData,
  set: CollectibleSet,
  current: string,
): LockedRow | null {
  if (!isSetVisible(data, set, current)) return null;
  return lockedRow(data, trainingLocked(data, set.spots ?? [], current));
}

/**
 * A point of interest shows once the user has reached its visible_after_mission
 * and its area is visible (ADR 0018): the TrainingGate rule. Its
 * lost_at_mission never hides it; a closed POI keeps its row.
 */
export function isPoiVisible(
  data: CuratedData,
  poi: TrainingGate,
  current: string,
): boolean {
  return isTrainingVisible(data, poi, current);
}

/**
 * Whether the user may write a found mark for POI `id` at `current`: the POI is
 * visible and a discovery kind. A hidden, unknown, service-kind, item, mission
 * or trophy id is not, so a forged form can't reach a POI past the current
 * mission. POIs are never tickable: isTickable stays false for their ids.
 */
export function isPoiMarkable(
  data: CuratedData,
  id: string,
  current: string,
): boolean {
  const poi = data.pois.find((p) => p.id === id);
  return (
    poi !== undefined &&
    isDiscoveryKind(poi.kind) &&
    isPoiVisible(data, poi, current)
  );
}

/**
 * Whether the user may tick `id` at `current`: a visible item, an opened
 * optional mission, a visible Fitness challenge, a visible trophy or a visible
 * collectible spot (ADR 0023). Anything hidden or unknown is not, so a forged
 * form can't reach content past the current mission.
 */
export function isTickable(
  data: CuratedData,
  id: string,
  current: string,
): boolean {
  const item = data.items.find((i) => i.id === id);
  if (item) return isVisible(data, item, current);
  const optional = data.optionalMissions.find((o) => o.slug === id);
  if (optional) return optional.opensOrder <= orderOf(data, current);
  const challenge = data.training.challenges.find((c) => c.id === id);
  if (challenge) return isTrainingVisible(data, challenge, current);
  const trophy = data.trophies.find((t) => t.id === id);
  if (trophy) return isTrophyVisible(data, trophy, current);
  return isSpotVisible(data, current, id);
}
