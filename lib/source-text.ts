import {
  collectibleTexts,
  itemTexts,
  normalizeAreaName,
  optionalTexts,
  poiTexts,
  profileTexts,
  romanceTexts,
  spotTexts,
  trainingTexts,
  trophyTexts,
  type CuratedData,
} from "./curated";

/**
 * The source text rule (ADR 0008, note 2026-12-03), used by the curated data
 * tests: rendered curated text states facts plainly and never names the guide
 * site or player behind one. Names live in `sources`, `evidence`, `verified`
 * and YAML comments only, none of which the app renders (parseCurated drops
 * them), so this rule reads only the texts the app can render. Same whole-word,
 * punctuation-insensitive matching as the other text rules. Pure; the app never
 * calls it.
 */

/**
 * Site names from docs/sources.md: the ranked list, the candidates and tier X.
 * Bare "Vice" is left out on purpose: it is also Vice City and Vice Beach.
 */
export const SOURCE_NAMES = [
  // Ranked
  "VI Field Guide",
  "PowerPyx",
  "gtabase",
  "IGN",
  "KeenGamer",
  "Leonida Streets",
  "Gamertag Mythras",
  "Game8",
  "GameWith",
  "PSNProfiles",
  "TrueAchievements",
  "gta.wiki",
  "Beebom",
  "Polygon",
  "VGC",
  "MetaForge",
  "Vandal",
  "OutputLag",
  "Output Lag",
  "ComicBook",
  "Rockstar Support",
  "GameSpot",
  "gameta",
  "PlayTheoryMedia",
  "Playtheory",
  "GamesRadar",
  "Game Rant",
  "GTABoom",
  "Push Square",
  "Rock Paper Shotgun",
  "RPS",
  "allthings.how",
  "Nerdschalk",
  "TheGamer",
  "Eurogamer",
  "How to Video Game",
  "Insider Gaming",
  "Leonipedia",
  "GIGA",
  "Gamer Guides",
  "Dexerto",
  "MapGenie",
  "Exophase",
  // Candidates
  "gry-online",
  "gamepressure",
  "3dmgame",
  "inven",
  "3DJuegos",
  "gameblog",
  "kamigame",
  "gamersky",
  "dengekionline",
  "gamewave",
  "shacknews",
  "fextralife",
  "famitsu",
  "Critical Hits",
  "Gamerch",
  "Multiplayer.it",
  "StopGame",
  "RankedBoost",
  "meowdb",
  "gtaboss",
  "GameTrek",
  "gmtreks",
  "gfinity",
  "gta6ops",
  // Tier X
  "The Games Wiki",
  "egamers",
  "gaming.net",
  "pro-gamer.gg",
  "happygamer",
  "gtasixvicecity",
  "gta6story",
  "gtadb",
  "Rare Thief",
  "Leonida Guide",
  "The Click",
  "Game Checklists",
  "gta6bugs",
  "gta6pedia",
  "gta6heists",
  "games.gg",
  "Tech4Gamers",
  "GameLeap",
  "Bloxodes",
  "GamesFuze",
] as const;

/** Phrases that attribute a fact to guides or players instead of stating it. */
export const ATTRIBUTION_PHRASES = [
  "guides say",
  "guides list",
  "some guides",
  "players report",
  "player reports",
  "players have",
  "players who",
  "player who",
  "according to",
  "footage",
] as const;

/** True when `text` contains `phrase` as whole words, ignoring case and punctuation. */
function contains(text: string, phrase: string): boolean {
  return ` ${normalizeAreaName(text)} `.includes(
    ` ${normalizeAreaName(phrase)} `,
  );
}

/** Every place where rendered curated text names a source or attributes a fact. */
export function sourceNameLeaks(data: CuratedData): string[] {
  const texts: { where: string; text: string }[] = [
    ...data.items.flatMap((item) =>
      itemTexts(item).map((text) => ({ where: `item ${item.id}`, text })),
    ),
    ...data.optionalMissions.flatMap((o) =>
      optionalTexts(o).map((text) => ({ where: `optional ${o.slug}`, text })),
    ),
    ...data.missions.flatMap((m) => [
      { where: `mission ${m.slug}`, text: m.title },
      ...(m.description === null
        ? []
        : [{ where: `mission ${m.slug} description`, text: m.description }]),
    ]),
    ...data.chapters.map((c) => ({
      where: `chapter ${c.slug}`,
      text: c.title,
    })),
    ...data.gates.flatMap((g) =>
      g.lost.map((text) => ({ where: `gate ${g.mission} lost`, text })),
    ),
    ...data.areas.map((a) => ({
      where: `area ${a.slug}`,
      text: [a.name, ...(a.aliases ?? [])].join(" "),
    })),
    ...trainingTexts(data.training),
    ...poiTexts(data.pois),
    ...trophyTexts(data.trophies),
    ...collectibleTexts(data.collectibles),
    ...spotTexts(data.collectibles),
    ...romanceTexts(data.romance),
    ...profileTexts(data.criminalProfile),
  ];
  const leaks: string[] = [];
  for (const { where, text } of texts) {
    for (const name of SOURCE_NAMES) {
      if (contains(text, name)) leaks.push(`${where} names ${name}`);
    }
    for (const phrase of ATTRIBUTION_PHRASES) {
      if (contains(text, phrase)) leaks.push(`${where} says ${phrase}`);
    }
  }
  return leaks;
}
