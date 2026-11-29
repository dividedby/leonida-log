export type LockedKind = "unlocks" | "counts" | "sets";

/**
 * "4 more unlock after Day Release"; one reads "1 more unlocks after ...".
 * With `kind` "counts" it reads "4 more count toward it after ..." for the
 * hidden links of a trophy, and with "sets" "4 more sets unlock after ..."
 * ("1 more set unlocks after ...") for a Collections group's hidden sets.
 */
export function lockedLabel(
  count: number,
  unlockMission: string,
  kind: LockedKind = "unlocks",
): string {
  const one = count === 1;
  const phrase = {
    unlocks: one ? "more unlocks" : "more unlock",
    counts: one ? "more counts toward it" : "more count toward it",
    sets: one ? "more set unlocks" : "more sets unlock",
  }[kind];
  return `${count} ${phrase} after ${unlockMission}`;
}
