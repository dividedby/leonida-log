import type { Theme } from "./db/schema";
import type { CuratedData } from "./curated";
import { profileView } from "./criminal-profile";
import { storyPosition, type StoryPosition } from "./home";
import { romanceView } from "./romance";
import { settingsView, type ThemeOption } from "./settings";

/**
 * View model for More. Only the current mission's own position shows: no
 * later mission, optional mission or chapter is named (ADR 0002). Romance and
 * Criminal profile are NavRows with a fixed subtitle (nothing is stored), each
 * offered only once its screen has something to show: before Coming Home
 * neither is, so neither row appears (ADR 0019).
 */
export interface MoreView {
  story: StoryPosition;
  guidance: { title: string; href: string; subtitle: string }[];
  theme: ThemeOption[];
  /** Read-only: a spoiler mode isn't built in v1 (ADR 0002). */
  spoilers: string;
}

export function moreView(
  data: CuratedData,
  current: string,
  theme: Theme,
): MoreView {
  return {
    story: storyPosition(data, current),
    guidance: [
      ...(romanceView(data, current, new Set()) === null
        ? []
        : [
            {
              title: "Romance",
              href: "/more/romance",
              subtitle: "Four levels",
            },
          ]),
      ...(profileView(data, current) === null
        ? []
        : [
            {
              title: "Criminal profile",
              href: "/more/criminal-profile",
              subtitle: "Five tiers",
            },
          ]),
    ],
    theme: settingsView(theme),
    spoilers: "Spoilers: safe. Opening later content isn't available in v1.",
  };
}
