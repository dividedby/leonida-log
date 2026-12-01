import {
  PROFILE_TIERS,
  type CuratedData,
  type ProfileTierName,
} from "./curated";
import { isTrainingVisible } from "./gates";

/**
 * View model for the Criminal profile screen (ADR 0019). Pages only render
 * it. Guidance only: nothing is stored. A tier shows from its own
 * visible_after_mission; the screen has no view (null) before the first one.
 */

/** A tier's place among the five. */
export type TierNumber = 1 | 2 | 3 | 4 | 5;

export interface ProfileTierView {
  tier: ProfileTierName;
  /** Place among all five tiers (1 to 5), whichever are visible: "N of 5". */
  number: TierNumber;
  /** What moves a character to this tier. */
  moves: string;
  /** What the tier does in play. */
  effects: string;
}

export interface ProfileView {
  tiers: ProfileTierView[];
}

export function profileView(
  data: CuratedData,
  current: string,
): ProfileView | null {
  const tiers = data.criminalProfile.tiers
    .filter((t) => isTrainingVisible(data, t, current))
    .map((t) => ({
      tier: t.tier,
      number: (PROFILE_TIERS.indexOf(t.tier) + 1) as TierNumber,
      moves: t.moves,
      effects: t.effects,
    }));
  return tiers.length === 0 ? null : { tiers };
}
