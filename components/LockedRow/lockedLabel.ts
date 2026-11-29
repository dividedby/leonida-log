/**
 * "4 more unlock after Day Release"; one reads "1 more unlocks after ...".
 * With `kind` "counts" it reads "4 more count toward it after ..." for the
 * hidden links of a trophy.
 */
export function lockedLabel(
  count: number,
  unlockMission: string,
  kind: "unlocks" | "counts" = "unlocks",
): string {
  const verb = kind === "counts" ? "count toward it" : "unlock";
  const one = kind === "counts" ? "counts toward it" : "unlocks";
  return `${count} more ${count === 1 ? one : verb} after ${unlockMission}`;
}
