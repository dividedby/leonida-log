import type { CuratedData } from "./curated";
import { missionsInChapter, pickerChapters } from "./gates";

/**
 * View model for the story-position picker (docs/design.md, Flow 1). Plain
 * data the page renders as-is. It is addressed by chapter number and global
 * mission order only: slugs spell titles, so none reach the client or a URL.
 * The opened chapter lists every mission's title (ADR 0002, 2026-12-02); no
 * other chapter's titles appear, and a chapter's name only once reached. The
 * selected mission also carries its description and no other row does (ADR
 * 0022). Progress is a status per chapter and mission, derived only from the
 * current mission's global order, so it names nothing more.
 */

/** Before, at or after the saved current mission; all "ahead" with none saved. */
export type PickerStatus = "done" | "current" | "ahead";

export interface PickerSelection {
  chapter?: number;
  /** Global mission order. */
  mission?: number;
}

export type PickerView =
  | {
      step: "chapter";
      chapters: { order: number; label: string; status: PickerStatus }[];
    }
  | {
      step: "mission";
      chapter: { order: number; label: string };
      missions: {
        order: number;
        number: number;
        title: string;
        selected: boolean;
        status: PickerStatus;
        /** Place in a run of missions playable in either order (ADR 0022); the group's slug never leaves the server. */
        group: { first: boolean; last: boolean } | null;
      }[];
      /** Only the selected mission carries its description (ADR 0022). */
      selected: {
        order: number;
        number: number;
        title: string;
        description: string | null;
        status: PickerStatus;
        /** Whether a main mission follows, so "Completed" can show; the next mission itself never leaves the server. */
        hasNext: boolean;
      } | null;
    };

/** "Chapter 2", plus the name once the chapter is reached. */
function chapterLabel(order: number, name: string | null): string {
  return name === null ? `Chapter ${order}` : `Chapter ${order} · ${name}`;
}

function statusOf(order: number, currentOrder: number | null): PickerStatus {
  if (currentOrder === null || order > currentOrder) return "ahead";
  return order === currentOrder ? "current" : "done";
}

/** Done when every mission is before the current one; current when it holds it. */
function chapterStatus(
  data: CuratedData,
  chapter: string,
  currentOrder: number | null,
): PickerStatus {
  const orders = data.missions
    .filter((m) => m.chapter === chapter)
    .map((m) => m.order);
  if (currentOrder === null || orders.length === 0) return "ahead";
  if (orders.every((o) => o < currentOrder)) return "done";
  return orders.includes(currentOrder) ? "current" : "ahead";
}

export function pickerView(
  data: CuratedData,
  current: string | null,
  sel: PickerSelection,
): PickerView {
  const chapters = pickerChapters(data, current);
  const currentOrder =
    data.missions.find((m) => m.slug === current)?.order ?? null;
  const chosen = chapters.find((c) => c.order === sel.chapter);
  if (!chosen) {
    return {
      step: "chapter",
      chapters: chapters.map((c) => ({
        order: c.order,
        label: chapterLabel(c.order, c.name),
        status: chapterStatus(data, c.slug, currentOrder),
      })),
    };
  }

  const missions = missionsInChapter(data, chosen.slug);
  const picked = missions.find((m) => m.order === sel.mission);
  return {
    step: "mission",
    chapter: {
      order: chosen.order,
      label: chapterLabel(chosen.order, chosen.name),
    },
    missions: missions.map((m) => ({
      order: m.order,
      number: m.number,
      title: m.title,
      selected: m === picked,
      group: m.group,
      status: statusOf(m.order, currentOrder),
    })),
    selected: picked
      ? {
          order: picked.order,
          number: picked.number,
          title: picked.title,
          description: picked.description,
          status: statusOf(picked.order, currentOrder),
          hasNext: data.missions.some((m) => m.order > picked.order),
        }
      : null,
  };
}

function missionAtOrder(data: CuratedData, raw: string | null) {
  return raw !== null && /^[0-9]+$/.test(raw)
    ? data.missions.find((m) => m.order === Number(raw))
    : undefined;
}

/**
 * Maps a submitted global mission order to its slug. Strict: digits only, in
 * range. The error never echoes the input.
 */
export function missionFromOrder(
  data: CuratedData,
  raw: string | null,
): string {
  const mission = missionAtOrder(data, raw);
  if (!mission) throw new Error("Invalid mission");
  return mission.slug;
}

/**
 * Maps a submitted global mission order to the slug of the main mission after
 * it, which may open the next chapter ("Completed"). As strict as
 * `missionFromOrder`, and it also throws on the last mission. The error never
 * echoes the input.
 */
export function missionAfterOrder(
  data: CuratedData,
  raw: string | null,
): string {
  const mission = missionAtOrder(data, raw);
  const next = mission && data.missions[data.missions.indexOf(mission) + 1];
  if (!next) throw new Error("Invalid mission");
  return next.slug;
}
