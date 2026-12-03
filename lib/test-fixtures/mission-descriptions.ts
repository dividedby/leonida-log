/**
 * What the 2026-12-02 research run wrote down for each main mission with a
 * description (ADR 0022), keyed by mission slug: its one-line summaries of the
 * guides' mission pages. It is the corpus for the near-copy rule
 * (lib/description-text.ts): a description in missions.yaml must not be a near
 * copy of its own lines. The lines are the run's notes, not guide text pasted
 * from a page, and live in a test fixture only, never in rendered data. Each
 * chapter's descriptions add their lines here.
 */
export const MISSION_DESCRIPTION_LINES: Record<string, string[]> = {
  prologue: ["Lucia wakes in prison, recalls the robbery behind it"],
  "gone-fishing": [
    "Jason's first job; a drop for Donnie gets complicated",
    "follow Donnie's plane by boat, collect drop packages",
  ],
  "gear-up": [
    "Buys long gun at Ammu-Nation, fights attackers outside",
    "buy a long gun at Ammu-Nation",
  ],
  "just-a-scratch": [
    "Damaged Ganado needs repairs at Coastal Auto Care",
    "repair Ganado at Coastal Auto Care",
  ],
  "lab-fees": ["Collect overdue rent from tenant of Brian's shop"],
  "unwanted-attention": [
    "Sneak into Hamlet impound, steal Phoenix for Brian",
    "take a car from Hamlet police impound unseen",
  ],
  pipework: [
    "Fix tenant's blocked sink so she pays",
    "fix Mandy's blocked sink so she pays rent",
  ],
  "hey-arnold": ["Broker went silent; Brian goes to find Arnold"],
  "island-dreams": ["Guide a bachelor party diving for shipwreck treasure"],
  "feng-shui": ["Night in, moving furniture, games, before Lucia returns"],
  "coming-home": ["Prepare house, collect Lucia from prison for a night out"],
  "buck-me": ["Visit Key Lento bank to open account, sets up BuckMe"],
  "clean-up-after-donnie": ["Package meant for Donnie vanished from riverbank"],
  "down-to-earth": [
    "Fly seaplane to collect and deliver Brian's package",
    "seaplane to pick up package, drop at 3 spots",
  ],
  "clear-skies": ["Jason flies cover for Pete's plane, then to a meeting"],
  "day-release": ["Jason and Lucia take a day off with Mattia and Kat"],
  swamped: [
    "Brian leads Jason into swamp to smooth over Kingfishers",
    "ride with Brian to Kingfishers' camp to make peace",
  ],
  "don-gone": ["Empty Donnie's trailer, get rid of his car"],
  recalibration: ["meet Cal, get ready for Mattia's next job"],
  "tourist-trap": ["Jason and Lucia collect a bag for Mattia"],
  "home-sweet-home": ["Lucia retrieves Jason's things, slips out unseen"],
  "discharge-time": ["Lucia reaches Vice City hospital to find Jason"],
};
