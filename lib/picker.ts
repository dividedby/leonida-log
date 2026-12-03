import type { CuratedData } from "./curated";
import { missionsInChapter, pickerChapters } from "./gates";

/**
 * View model for the story-position picker (docs/design.md, Flow 1). Plain
 * data the page renders as-is. It is addressed by chapter number and global
 * mission order only: slugs spell titles, so none reach the client or a URL.
 * The opened chapter lists every mission's title (ADR 0002, 2026-12-02); no
 * other chapter's titles appear, and a chapter's name only once reached. The
 * selected mission also carries its description and no other row does (ADR
 * 0022).
 */

export interface PickerSelection {
  chapter?: number;
  /** Global mission order. */
  mission?: number;
}

export type PickerView =
  | {
      step: "chapter";
      chapters: { order: number; label: string }[];
    }
  | {
      step: "mission";
      chapter: { order: number; label: string };
      missions: {
        order: number;
        number: number;
        title: string;
        selected: boolean;
        /** Place in a run of missions playable in either order (ADR 0022); the group's slug never leaves the server. */
        group: { first: boolean; last: boolean } | null;
      }[];
      /** Only the selected mission carries its description (ADR 0022). */
      selected: {
        order: number;
        number: number;
        title: string;
        description: string | null;
      } | null;
    };

/** "Chapter 2", plus the name once the chapter is reached. */
function chapterLabel(order: number, name: string | null): string {
  return name === null ? `Chapter ${order}` : `Chapter ${order} · ${name}`;
}

export function pickerView(
  data: CuratedData,
  current: string | null,
  sel: PickerSelection,
): PickerView {
  const chapters = pickerChapters(data, current);
  const chosen = chapters.find((c) => c.order === sel.chapter);
  if (!chosen) {
    return {
      step: "chapter",
      chapters: chapters.map((c) => ({
        order: c.order,
        label: chapterLabel(c.order, c.name),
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
    })),
    selected: picked
      ? {
          order: picked.order,
          number: picked.number,
          title: picked.title,
          description: picked.description,
        }
      : null,
  };
}

/**
 * Maps a submitted global mission order to its slug. Strict: digits only, in
 * range. The error never echoes the input.
 */
export function missionFromOrder(
  data: CuratedData,
  raw: string | null,
): string {
  const mission =
    raw !== null && /^[0-9]+$/.test(raw)
      ? data.missions.find((m) => m.order === Number(raw))
      : undefined;
  if (!mission) throw new Error("Invalid mission");
  return mission.slug;
}
