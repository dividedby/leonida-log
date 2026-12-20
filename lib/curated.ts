import { z } from "zod";
import { normalize } from "./normalize";

/**
 * Curated data schemas and cross-file validation. Pure: no I/O, safe to import
 * anywhere. Reading the YAML files is lib/curated-load.ts (server only).
 *
 * Mission order is derived from list position among the main missions in
 * missions.yaml, never stored, so it cannot disagree with the list. Optional
 * missions (any other kind) are listed after the mains and carry no order of
 * their own: they open and close relative to main missions.
 *
 * training.yaml (ADR 0012) holds the Stats how-to: rules and Fitness
 * challenges. Entries have no gate; each carries its own visible_after_mission.
 *
 * pois.yaml (ADR 0018) holds the points of interest, among them the training
 * places Where to train shows (`kind: training`). Each carries its own
 * visible_after_mission and a required area. A POI id shares one id space with
 * items, missions, challenges, trophies and collectible sets.
 *
 * trophies.yaml (ADR 0014) holds the game's 55 trophies. Each carries its own
 * visible_after_mission, and a trophy id is ticked in item_checks like an item
 * id, so it is unique across items, optional missions, challenges and trophies.
 *
 * collectibles.yaml (ADR 0016) holds the collectible sets the Collections
 * screen counts. Each set carries its own visible_after_mission (and an
 * optional area), like a training entry. A set id is stored in
 * collectible_counts, not item_checks, but it still shares one id space with
 * items, missions, challenges and trophies so an id never names two things.
 * A set may list `spots` (ADR 0023): each with its own area, location line,
 * visible_after_mission, sources and evidence. A spot tick is stored in
 * item_checks under the spot's id, so spot ids share the one id space too.
 *
 * romance.yaml and criminal-profile.yaml (ADR 0019) hold the two v7 guidance
 * screens' text: the relationship level ladder, what raises and lowers it and
 * the late stakes block; and the five criminal profile tiers. Every entry
 * carries its own visible_after_mission, sources and a required `evidence`
 * note (stripped on load, ADR 0008). Their ids share one id space with items,
 * missions, challenges, trophies, collectible sets and POIs. The stakes block
 * also carries a required `before_gate` (the first gate at or after its
 * visible_after_mission, the one later mission its text may name) and an
 * optional `lost_at_mission`, like an item. The optional
 * `romance: true` flag on an item or an optional mission marks a checklist row
 * that moves the relationship meter.
 *
 * Main missions may carry a `description` (the picker's confirm card) and a
 * `parallel_group` (consecutive missions that can be played in either order;
 * the picker labels them "Any order"), both ADR 0022. The group slug is
 * background data and never leaves the server. They may also carry `aliases`
 * (ADR 0020, amended 2026-12-04): other names for the mission, such as an
 * in-game objective, found by search once the mission is reached.
 *
 * Areas (ADR 0010) are map regions and districts named in areas.yaml. They are
 * a separate namespace from missions and items: only their own slugs and names
 * must be unique.
 */

const slug = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "must be a kebab-case slug");
const text = z.string().trim().min(1);

export const CATEGORIES = [
  "Stats",
  "Vehicles",
  "Focus",
  "Collectibles",
  "Money",
  "Romance",
  "Criminal profile",
  "Side missions",
  "General",
] as const;

const sourceSchema = z.strictObject({
  url: z.url({ protocol: /^https$/ }),
  title: text,
  accessed: z.iso.date(),
});

/**
 * Why an entry carries the value it does (ADR 0008). Background for research
 * only: parseCurated drops it, and `verified`, so the app can never render
 * a confidence label.
 */
export const EVIDENCE_BASES = [
  "two-sources",
  "explicit-source",
  "first-hand",
  "best-guess",
  "safe-bound",
] as const;

const evidenceSchema = z.strictObject({
  basis: z.enum(EVIDENCE_BASES),
  note: text.optional(),
});

export const AREA_KINDS = ["county", "region", "district"] as const;

const areaSchema = z.strictObject({
  slug,
  name: text,
  /** county > region > district; the parent rules are in parseCurated. */
  kind: z.enum(AREA_KINDS),
  /** Other names the text rule also treats as naming this area. */
  aliases: z.array(text).optional(),
  visible_after_mission: slug,
  parent: slug.optional(),
  evidence: evidenceSchema.optional(),
  sources: z.array(sourceSchema).min(1),
});

type RawArea = z.infer<typeof areaSchema>;

const areasFileSchema = z.strictObject({ areas: z.array(areaSchema) });

/** One or more other names; parseCurated checks each against its entry (ADR 0020). */
const aliasList = z.array(text).min(1);

/** One or more collectible set ids; parseCurated checks each is a set (ADR 0023). */
const collectionList = z.array(slug).min(1);

/** The paid editions an entry can need (ADR 0021). A player who doesn't own one doesn't see the entry. */
export const EDITIONS = ["ultimate", "gta-plus"] as const;
export type Edition = (typeof EDITIONS)[number];

const itemSchema = z.strictObject({
  id: slug,
  title: text,
  category: z.enum(CATEGORIES),
  before_gate: slug,
  visible_after_mission: slug,
  lost_at_mission: slug.optional(),
  verified: z.boolean(),
  evidence: evidenceSchema.optional(),
  how_to: text,
  location: text.optional(),
  /** Other names for the item, found by search and shown on its detail page (ADR 0020). */
  aliases: aliasList.optional(),
  /** Collectible set ids the detail page links, once each shows and lists spots (ADR 0023). */
  collections: collectionList.optional(),
  area: slug.optional(),
  /** A POI id (ADR 0018); the item takes its area from it, so `area` must be unset. */
  poi: slug.optional(),
  /** Moves the relationship meter: the Romance screen lists the row (ADR 0019). */
  romance: z.literal(true).optional(),
  /** Hidden unless the player owns this edition (ADR 0021). */
  requires: z.enum(EDITIONS).optional(),
  sources: z.array(sourceSchema).min(1),
});

type RawItem = z.infer<typeof itemSchema>;

const itemsFileSchema = z.strictObject({ items: z.array(itemSchema) });

export const STATS = ["Strength", "Cardio", "Focus"] as const;

/** Fields every training.yaml entry carries. `area`, if set, gates it too. */
const trainingEntryShape = {
  visible_after_mission: slug,
  area: slug.optional(),
  evidence: evidenceSchema.optional(),
};
const requiredSources = z.array(sourceSchema).min(1);

const ruleSchema = z.strictObject({
  stat: z.enum(STATS),
  line: text,
  sources: requiredSources.optional(),
  ...trainingEntryShape,
});

const challengeSchema = z.strictObject({
  id: slug,
  title: text,
  requirement: text,
  sources: requiredSources,
  ...trainingEntryShape,
});

const trainingFileSchema = z.strictObject({
  rules: z.array(ruleSchema),
  challenges: z.array(challengeSchema),
});

type RawRule = z.infer<typeof ruleSchema>;
type RawChallenge = z.infer<typeof challengeSchema>;

/** Kinds of POI (ADR 0018). Not the Places screen's order: that is `PLACES_KIND_ORDER`. */
export const POI_KINDS = [
  "training",
  "shop",
  "safehouse",
  "service",
  "activity",
  "landmark",
  "easter-egg",
  "viewpoint",
] as const;
/** The kinds a player marks found; the rest are services. */
export const DISCOVERY_KINDS = ["landmark", "easter-egg", "viewpoint"] as const;
export function isDiscoveryKind(kind: string): boolean {
  return (DISCOVERY_KINDS as readonly string[]).includes(kind);
}
/** The Places screen's sections in order: discovery kinds first (docs/design.md "Places (v6)"). */
export const PLACES_KIND_ORDER = [
  "landmark",
  "easter-egg",
  "viewpoint",
  "training",
  "shop",
  "safehouse",
  "service",
  "activity",
] as const satisfies readonly (typeof POI_KINDS)[number][];
/** Shops carry one of these and no other kind may (ADR 0018). */
export const SHOP_SUBTYPES = [
  "clothing",
  "weapons",
  "vehicle-mods",
  "other",
] as const;

const poiSchema = z.strictObject({
  id: slug,
  name: text,
  kind: z.enum(POI_KINDS),
  /** Shops only; parseCurated checks it. */
  subtype: z.enum(SHOP_SUBTYPES).optional(),
  area: slug,
  visible_after_mission: slug,
  lost_at_mission: slug.optional(),
  /** One line in the app's own words; the blurred text on an easter egg. */
  description: text.optional(),
  /** Other names for the place, found by search and never shown (ADR 0020). */
  aliases: aliasList.optional(),
  /** Required on `training` (parseCurated checks it). */
  stats: z.array(z.enum(STATS)).optional(),
  /** Required on `training`, optional on any other kind. */
  fee: text.optional(),
  /** Hidden unless the player owns this edition (ADR 0021). */
  requires: z.enum(EDITIONS).optional(),
  sources: requiredSources,
  evidence: evidenceSchema.optional(),
});

const poisFileSchema = z.strictObject({ pois: z.array(poiSchema) });

type RawPoi = z.infer<typeof poiSchema>;

export const TROPHY_GRADES = ["Platinum", "Gold", "Silver", "Bronze"] as const;
/** The four sections of the Trophies screen, in order (ADR 0014). */
export const TROPHY_KINDS = ["story", "side", "activity", "collect"] as const;
/** The game's list: 55 trophies split this way. */
export const TROPHY_GRADE_COUNTS = {
  Platinum: 1,
  Gold: 2,
  Silver: 6,
  Bronze: 46,
} as const satisfies Record<(typeof TROPHY_GRADES)[number], number>;

const trophySchema = z.strictObject({
  id: slug,
  /** The in-game title as written. */
  name: text,
  grade: z.enum(TROPHY_GRADES),
  kind: z.enum(TROPHY_KINDS),
  /** Our own words, never the in-game description (the near-copy rule). */
  requirement: text,
  visible_after_mission: slug,
  /** Item ids and optional mission slugs that count toward it; may be empty. */
  links: z.array(slug),
  sources: requiredSources,
  evidence: evidenceSchema.optional(),
});

const trophiesFileSchema = z.strictObject({ trophies: z.array(trophySchema) });

type RawTrophy = z.infer<typeof trophySchema>;

/** The four groups of the Collections screen, in order (ADR 0016). */
export const COLLECTIBLE_GROUPS = [
  "collections",
  "exploration",
  "activities",
  "discovery",
] as const;

/** The longest a spot's location may be, in words (ADR 0023). */
export const SPOT_LOCATION_MAX_WORDS = 20;
/** The longest a spot's section label may be, in words (ADR 0023). */
export const SPOT_SECTION_MAX_WORDS = 6;

/** What a set's `total` counts: its spots (the default) or its sections (ADR 0023). */
export const SET_COUNTS = ["spots", "sections"] as const;

/** One findable spot of a collectible set (ADR 0023). A later ADR may add a position. */
const spotSchema = z.strictObject({
  id: slug,
  area: slug,
  /** One line in our own words: how to find it. The spot row's label. */
  location: text,
  /**
   * The set page heading the spot sits under: a short label ("Key Lento").
   * Every spot of a set has one or none; parseCurated checks it.
   */
  section: text.optional(),
  visible_after_mission: slug,
  sources: requiredSources,
  evidence: evidenceSchema.optional(),
});

type RawSpot = z.infer<typeof spotSchema>;

const collectibleSetSchema = z.strictObject({
  id: slug,
  name: text,
  group: z.enum(COLLECTIBLE_GROUPS),
  total: z.int().min(1),
  /** The figure the game calls 100% when it is below the total. */
  completion_target: z.int().min(1).optional(),
  /** A trophy id and the count that earns it: both or neither. */
  trophy: slug.optional(),
  trophy_target: z.int().min(1).optional(),
  visible_after_mission: slug,
  area: slug.optional(),
  /**
   * What `total` counts (ADR 0023): the spots (default) or the sections the
   * spots sit in. `sections` needs a section on every spot.
   */
  counts: z.enum(SET_COUNTS).optional(),
  /**
   * What the count is called, said after it ("N of 18 meditations"): one or two
   * lowercase words. Absent: "sets" for `counts: sections`, none for spots.
   */
  unit: z
    .string()
    .regex(/^[a-z]+(?: [a-z]+)?$/, "must be one or two lowercase words")
    .optional(),
  /** Where each one is (ADR 0023). A set is complete when it lists exactly `total` (spots or sections). */
  spots: z.array(spotSchema).optional(),
  sources: requiredSources,
  evidence: evidenceSchema.optional(),
});

const collectiblesFileSchema = z.strictObject({
  sets: z.array(collectibleSetSchema),
});

type RawCollectibleSet = z.infer<typeof collectibleSetSchema>;

/** The evidence a romance.yaml or criminal-profile.yaml entry must carry: a note says why. */
const requiredEvidenceSchema = z.strictObject({
  basis: z.enum(EVIDENCE_BASES),
  note: text,
});

/** Fields every romance.yaml and criminal-profile.yaml entry carries. */
const guidanceEntryShape = {
  visible_after_mission: slug,
  sources: requiredSources,
  evidence: requiredEvidenceSchema,
};

export const ROMANCE_LEVELS = [1, 2, 3, 4] as const;

const romanceLevelSchema = z.strictObject({
  id: slug,
  level: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  name: text,
  summary: text,
  ...guidanceEntryShape,
});

const romanceListEntrySchema = z.strictObject({
  id: slug,
  text,
  ...guidanceEntryShape,
});

/**
 * The late stakes block. `before_gate` is the point of no return the warning
 * is for (it may be named while the block shows, as an item's own gate may,
 * ADR 0002); `lost_at_mission` closes the block, as an item's does.
 */
const romanceStakesSchema = z.strictObject({
  id: slug,
  before_gate: slug,
  lost_at_mission: slug.optional(),
  lines: z.array(text).min(1),
  ...guidanceEntryShape,
});

const romanceFileSchema = z
  .strictObject({
    levels: z.array(romanceLevelSchema),
    raises: z.array(romanceListEntrySchema),
    lowers: z.array(romanceListEntrySchema),
    stakes: romanceStakesSchema,
  })
  .superRefine((file, ctx) => {
    const inOrder =
      file.levels.length === ROMANCE_LEVELS.length &&
      file.levels.every((l, i) => l.level === ROMANCE_LEVELS[i]);
    if (!inOrder) {
      ctx.addIssue({
        code: "custom",
        path: ["levels"],
        message: "must be levels 1 to 4 once each, in order",
      });
    }
  });

type RawRomanceLevel = z.infer<typeof romanceLevelSchema>;
type RawRomanceListEntry = z.infer<typeof romanceListEntrySchema>;
type RawRomanceStakes = z.infer<typeof romanceStakesSchema>;

/** The five criminal profile tiers, lowest to highest. */
export const PROFILE_TIERS = [
  "Professional",
  "Hardened",
  "Violent",
  "Psycho",
  "Irredeemable",
] as const;

const profileTierSchema = z.strictObject({
  id: slug,
  tier: z.enum(PROFILE_TIERS),
  /** What moves a character to this tier. */
  moves: text,
  /** What the tier does in play. */
  effects: text,
  ...guidanceEntryShape,
});

const criminalProfileFileSchema = z
  .strictObject({ tiers: z.array(profileTierSchema) })
  .superRefine((file, ctx) => {
    const inOrder =
      file.tiers.length === PROFILE_TIERS.length &&
      file.tiers.every((t, i) => t.tier === PROFILE_TIERS[i]);
    if (!inOrder) {
      ctx.addIssue({
        code: "custom",
        path: ["tiers"],
        message:
          "must be Professional, Hardened, Violent, Psycho and Irredeemable once each, in order",
      });
    }
  });

type RawProfileTier = z.infer<typeof profileTierSchema>;

export const MISSION_KINDS = [
  "main",
  "optional",
  "strangers-and-freaks",
  "hourglass",
  "side-job",
] as const;
export const CHARACTERS = ["jason", "lucia", "both"] as const;

/** Fields only a main mission carries (ADR 0022); an optional mission must not set them. */
const MAIN_ONLY_FIELDS = ["description", "parallel_group"] as const;
/** The longest a main mission's description may be (ADR 0022). */
const DESCRIPTION_MAX_WORDS = 20;

/** Fields only a non-main mission carries; a main mission must not set them. */
const OPTIONAL_ONLY_FIELDS = [
  "character",
  "opens_after",
  "closes_at",
  "sources",
  "note",
  "area",
  "romance",
  "collections",
] as const;
/** Of those, the ones a non-main mission must set. */
const OPTIONAL_REQUIRED_FIELDS = [
  "character",
  "opens_after",
  "closes_at",
  "sources",
] as const;

const missionSchema = z
  .strictObject({
    slug: slug.refine((s) => s !== "never", 'slug "never" is reserved'),
    title: text,
    chapter: slug,
    kind: z.enum(MISSION_KINDS).default("main"),
    character: z.enum(CHARACTERS).optional(),
    opens_after: slug.optional(),
    closes_at: slug.optional(),
    sources: z.array(sourceSchema).min(1).optional(),
    note: text.optional(),
    /** Setup and goal in our own words, shown on the picker's confirm card; main missions only (ADR 0022). */
    description: text.optional(),
    /** Slug shared by consecutive main missions playable in either order; main missions only (ADR 0022). */
    parallel_group: slug.optional(),
    /** Other names, found by search (ADR 0020); shown on the detail page of an optional mission. A main mission's are search-only. */
    aliases: aliasList.optional(),
    /** Words of the title that curated text must not name before the mission shows (ADR 0002, amended 2026-12-20). Never searched or shown. */
    title_words: aliasList.optional(),
    /** Collectible set ids the detail page links (ADR 0023); optional missions only. */
    collections: collectionList.optional(),
    area: slug.optional(),
    /** Moves the relationship meter (ADR 0019); optional missions only. */
    romance: z.literal(true).optional(),
    evidence: evidenceSchema.optional(),
  })
  .superRefine((m, ctx) => {
    const fields = m.kind === "main" ? OPTIONAL_ONLY_FIELDS : [];
    for (const field of fields) {
      if (m[field] !== undefined) {
        ctx.addIssue({
          code: "custom",
          path: [field],
          message: `must not be set on a main mission`,
        });
      }
    }
    if (m.kind !== "main") {
      for (const field of MAIN_ONLY_FIELDS) {
        if (m[field] !== undefined) {
          ctx.addIssue({
            code: "custom",
            path: [field],
            message: `must not be set on an optional mission`,
          });
        }
      }
      for (const field of OPTIONAL_REQUIRED_FIELDS) {
        if (m[field] === undefined) {
          ctx.addIssue({
            code: "custom",
            path: [field],
            message: `is required for kind "${m.kind}"`,
          });
        }
      }
    }
  });

const missionsFileSchema = z.strictObject({
  chapters: z.array(z.strictObject({ slug, title: text })).min(1),
  missions: z.array(missionSchema).min(1),
});

const gatesFileSchema = z.strictObject({
  gates: z.array(
    z.strictObject({
      mission: slug,
      lost: z.array(text).min(1),
      sources: z.array(sourceSchema).min(1),
    }),
  ),
});

export type Source = z.infer<typeof sourceSchema>;
export type EvidenceBasis = (typeof EVIDENCE_BASES)[number];
/** An item as the app sees it: research background (`verified`, `evidence`) removed. */
export type Item = Omit<RawItem, "verified" | "evidence">;
/** A county, map region or district; research background (`evidence`) removed. */
export type Area = Omit<RawArea, "evidence">;
export type Category = (typeof CATEGORIES)[number];
export type Stat = (typeof STATS)[number];
/** The training entries as the app sees them: research background (`evidence`) removed. */
export type TrainingRule = Omit<RawRule, "evidence">;
export type FitnessChallenge = Omit<RawChallenge, "evidence">;
export interface Training {
  /** In file order. */
  rules: TrainingRule[];
  challenges: FitnessChallenge[];
}
/** A point of interest as the app sees it: research background (`evidence`) removed. */
export type Poi = Omit<RawPoi, "evidence">;
export type PoiKind = (typeof POI_KINDS)[number];
export type ShopSubtype = (typeof SHOP_SUBTYPES)[number];
/** A trophy as the app sees it: research background (`evidence`) removed. */
export type Trophy = Omit<RawTrophy, "evidence">;
export type TrophyGrade = (typeof TROPHY_GRADES)[number];
export type TrophyKind = (typeof TROPHY_KINDS)[number];
/** A collectible spot as the app sees it: research background (`evidence`) removed. */
export type CollectibleSpot = Omit<RawSpot, "evidence">;
/** A collectible set as the app sees it: research background (`evidence`) removed, on its spots too. */
export type CollectibleSet = Omit<RawCollectibleSet, "evidence" | "spots"> & {
  spots?: CollectibleSpot[];
};
/** A spot's section labels in first-appearance order, each once; spots without one add nothing. */
export function distinctSections(
  spots: readonly Pick<CollectibleSpot, "section">[] | undefined,
): string[] {
  return [
    ...new Set(
      (spots ?? []).flatMap((p) =>
        p.section === undefined ? [] : [p.section],
      ),
    ),
  ];
}

/**
 * Whether a set's count comes from its ticked spots (ADR 0023): it lists
 * exactly `total` of them, or, for a set counted in sections, exactly `total`
 * distinct sections. A set with fewer, or none, keeps the manual counter.
 */
export function isSetComplete(
  set: Pick<CollectibleSet, "spots" | "total" | "counts">,
): boolean {
  return set.counts === "sections"
    ? distinctSections(set.spots).length === set.total
    : (set.spots?.length ?? 0) === set.total;
}
export type CollectibleGroup = (typeof COLLECTIBLE_GROUPS)[number];
/** A romance.yaml entry as the app sees it: research background (`evidence`) removed. */
export type RomanceLevel = Omit<RawRomanceLevel, "evidence">;
export type RomanceListEntry = Omit<RawRomanceListEntry, "evidence">;
export type RomanceStakes = Omit<RawRomanceStakes, "evidence">;
export interface Romance {
  /** Levels 1 to 4 in order. */
  levels: RomanceLevel[];
  /** In file order. */
  raises: RomanceListEntry[];
  lowers: RomanceListEntry[];
  stakes: RomanceStakes;
}
/** A criminal profile tier as the app sees it: research background (`evidence`) removed. */
export type ProfileTier = Omit<RawProfileTier, "evidence">;
export type ProfileTierName = (typeof PROFILE_TIERS)[number];
export interface CriminalProfile {
  /** The five tiers in order. */
  tiers: ProfileTier[];
}
export type MissionKind = (typeof MISSION_KINDS)[number];
export type Character = (typeof CHARACTERS)[number];

export interface Chapter {
  slug: string;
  title: string;
  /** 1-based position in the story. */
  order: number;
  missionCount: number;
}

export interface Mission {
  slug: string;
  title: string;
  chapter: string;
  /** 1-based position across the whole game. */
  order: number;
  /** 1-based position inside its chapter. */
  chapterOrder: number;
  /** The picker's confirm-card line (ADR 0022); also searched and shown on a result once the mission is reached (ADR 0020). */
  description: string | null;
  /** Other names for it, such as an in-game objective (ADR 0020, amended 2026-12-04). Search only. */
  aliases?: string[];
  /** Words of the title the text rules also ban before it shows (ADR 0002, amended 2026-12-20). Server only: never rendered, sent or searched. */
  titleWords?: string[];
  /** Slug of the group of missions playable in either order (ADR 0022). Server only: never rendered or sent to the client. */
  parallelGroup: string | null;
}

/**
 * A mission that is not on the story path: it opens after `opensAnchor` (a
 * main mission, resolved through any chain of optionals) and closes when the
 * story reaches `closesAt`, or never.
 */
export interface OptionalMission {
  slug: string;
  title: string;
  kind: Exclude<MissionKind, "main">;
  chapter: string;
  character: Character;
  note?: string;
  /** Other names for it (ADR 0020). */
  aliases?: string[];
  /** Words of the title the text rules also ban before it opens (ADR 0002, amended 2026-12-20). Server only. */
  titleWords?: string[];
  /** Collectible set ids related to it (ADR 0023). */
  collections?: string[];
  /** Slug of the area it starts in; unset means Anywhere. */
  area?: string;
  /** Moves the relationship meter (ADR 0019). */
  romance?: true;
  sources: Source[];
  /** The main mission the opens_after chain ends at. */
  opensAnchor: string;
  /** Global order of `opensAnchor`. */
  opensOrder: number;
  /** A main mission slug, or "never". */
  closesAt: string;
  /** Global order of `closesAt`; null for "never". */
  closesOrder: number | null;
}

/** A point of no return, keyed by the mission that triggers it. */
export interface Gate {
  mission: string;
  /** Global order of `mission`. */
  order: number;
  lost: string[];
  sources: Source[];
}

export interface CuratedData {
  chapters: Chapter[];
  /** Main missions only: the story path and everything the picker offers. */
  missions: Mission[];
  /** Sorted by opensOrder, then file order. */
  optionalMissions: OptionalMission[];
  /** Sorted by order. */
  gates: Gate[];
  items: Item[];
  /** In file order. */
  areas: Area[];
  training: Training;
  /** In file order; every kind, the training places included. */
  pois: Poi[];
  /** In file order, which is section order. */
  trophies: Trophy[];
  /** In file order; the screen groups them by `group`. */
  collectibles: CollectibleSet[];
  romance: Romance;
  criminalProfile: CriminalProfile;
}

/** Parsed-but-unvalidated file contents, keyed the way the loader reads them. */
export interface CuratedRaw {
  missions: unknown;
  gates: unknown;
  areas: unknown;
  training: unknown;
  pois: unknown;
  trophies: unknown;
  collectibles: unknown;
  romance: unknown;
  criminalProfile: unknown;
  /** Keyed by file name without extension (`items/<key>.yaml`). */
  itemFiles: Record<string, unknown>;
}

export class CuratedValidationError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super(`Invalid curated data (${issues.length}):\n- ${issues.join("\n- ")}`);
    this.name = "CuratedValidationError";
    this.issues = issues;
  }
}

function schemaIssues(file: string, error: z.ZodError): string[] {
  return error.issues.map((i) => {
    const path = i.path.length > 0 ? `${i.path.join(".")}: ` : "";
    return `${file}: ${path}${i.message}`;
  });
}

/** Drops the research background the app must never render (ADR 0008). */
function withoutBackground(item: RawItem): Item {
  const out: Partial<RawItem> = { ...item };
  delete out.verified;
  delete out.evidence;
  return out as Item;
}

/**
 * The one normalisation for area names: lowercase, runs of anything but letters
 * and digits become one space, trimmed. Uniqueness here and the text rule's
 * matching (lib/area-text.ts) both use it, so they cannot drift.
 */
export function normalizeAreaName(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function withoutAreaBackground(area: RawArea): Area {
  const out: Partial<RawArea> = { ...area };
  delete out.evidence;
  return out as Area;
}

function withoutEvidence<T extends { evidence?: unknown }>(
  entry: T,
): Omit<T, "evidence"> {
  const out: Partial<T> = { ...entry };
  delete out.evidence;
  return out as Omit<T, "evidence">;
}

/** One piece of training text the app can render, and the mission it can first show at. */
export interface TrainingText {
  where: string;
  text: string;
  visibleAfter: string;
}

/**
 * The renderable text of every training entry, for the text rules: a rule's
 * line, a challenge's title and requirement. Each shows
 * no earlier than the entry's own visible_after_mission. Source titles and
 * evidence are never rendered.
 */
export function trainingTexts(training: Training): TrainingText[] {
  return [
    ...training.rules.map((r) => ({
      where: `training rule ${r.stat}`,
      text: r.line,
      visibleAfter: r.visible_after_mission,
    })),
    ...training.challenges.map((c) => ({
      where: `training challenge ${c.id}`,
      text: `${c.title} ${c.requirement}`,
      visibleAfter: c.visible_after_mission,
    })),
  ];
}

/** One piece of POI text the app can render, and the mission it can first show at. */
export interface PoiText {
  where: string;
  text: string;
  visibleAfter: string;
}

/**
 * The renderable text of every POI, for the text rules: its name, description
 * and fee, and each alias as a text of its own (ADR 0020: search matches it, so
 * the rules read it at the POI's gate; apart, so a phrase never spans two
 * aliases), no earlier than its own visible_after_mission (its area shows no
 * later, which parseCurated checks). Source titles and evidence are never
 * rendered.
 */
export function poiTexts(pois: Poi[]): PoiText[] {
  return pois.flatMap((p) =>
    [
      `${p.name} ${p.description ?? ""} ${p.fee ?? ""}`,
      ...(p.aliases ?? []),
    ].map((text) => ({
      where: `poi ${p.id}`,
      text,
      visibleAfter: p.visible_after_mission,
    })),
  );
}

/**
 * The texts of an item the text rules read, each on its own: its title, how_to
 * and location together, then each alias (ADR 0020), all shown at the item's
 * visible_after_mission.
 */
export function itemTexts(item: Item): string[] {
  return [
    `${item.title} ${item.how_to} ${item.location ?? ""}`,
    ...(item.aliases ?? []),
  ];
}

/**
 * The texts of an optional mission the text rules read, each on its own: its
 * title and note together, then each alias (ADR 0020), all shown from the
 * mission's `opens_after` anchor.
 */
export function optionalTexts(o: OptionalMission): string[] {
  return [`${o.title} ${o.note ?? ""}`, ...(o.aliases ?? [])];
}

/** One piece of Romance or Criminal profile text the app can render, and the mission it can first show at. */
export interface GuidanceText {
  where: string;
  text: string;
  visibleAfter: string;
  /** A later main mission this text may name: the stakes block's own before_gate (ADR 0002, as an item's gate). */
  ownGate?: string;
}

/**
 * The renderable text of romance.yaml, for the text rules: a level's name and
 * summary, a raise's or lower's text and every stakes line, each no earlier
 * than its own visible_after_mission. Source titles and evidence are never
 * rendered.
 */
export function romanceTexts(romance: Romance): GuidanceText[] {
  return [
    ...romance.levels.map((l) => ({
      where: `romance ${l.id}`,
      text: `${l.name ?? ""} ${l.summary}`,
      visibleAfter: l.visible_after_mission,
    })),
    ...[...romance.raises, ...romance.lowers].map((e) => ({
      where: `romance ${e.id}`,
      text: e.text,
      visibleAfter: e.visible_after_mission,
    })),
    {
      where: `romance ${romance.stakes.id}`,
      text: romance.stakes.lines.join(" "),
      visibleAfter: romance.stakes.visible_after_mission,
      ownGate: romance.stakes.before_gate,
    },
  ];
}

/**
 * The renderable text of criminal-profile.yaml, for the text rules: each tier's
 * name (a fixed word), what moves it and what it does, no earlier than the
 * tier's own visible_after_mission.
 */
export function profileTexts(profile: CriminalProfile): GuidanceText[] {
  return profile.tiers.map((t) => ({
    where: `profile ${t.id}`,
    text: `${t.tier} ${t.moves} ${t.effects}`,
    visibleAfter: t.visible_after_mission,
  }));
}

/** One piece of trophy text the app can render, and the mission it can first show at. */
export interface TrophyText {
  where: string;
  text: string;
  visibleAfter: string;
}

/**
 * The renderable text of every trophy, for the text rules: its name and
 * requirement, no earlier than its own visible_after_mission. Source titles and
 * evidence are never rendered.
 */
export function trophyTexts(trophies: Trophy[]): TrophyText[] {
  return trophies.map((t) => ({
    where: `trophy ${t.id}`,
    text: `${t.name} ${t.requirement}`,
    visibleAfter: t.visible_after_mission,
  }));
}

/** One piece of collectible text the app can render, and the mission it can first show at. */
export interface CollectibleText {
  where: string;
  text: string;
  visibleAfter: string;
}

/**
 * The renderable text of every collectible set, for the text rules: its name
 * and its unit, if any, no earlier than its own visible_after_mission (its area, if set, shows no
 * later, which parseCurated checks). Source titles and evidence are never
 * rendered.
 */
export function collectibleTexts(sets: CollectibleSet[]): CollectibleText[] {
  return sets.flatMap((s) =>
    [s.name, ...(s.unit === undefined ? [] : [s.unit])].map((text) => ({
      where: `set ${s.id}`,
      text,
      visibleAfter: s.visible_after_mission,
    })),
  );
}

/** One piece of collectible spot text the app can render, and the mission it can first show at. */
export interface SpotText {
  where: string;
  text: string;
  visibleAfter: string;
}

/**
 * The renderable text of every collectible spot (ADR 0023), for the text rules:
 * its location and its section, if any, as texts of their own (a phrase never
 * spans the two), no earlier than the spot's own visible_after_mission (its set
 * and area show no later, which parseCurated checks). A section heading shows
 * from its first visible spot, and every spot carrying the label is read at its
 * own gate, so the earliest one holds the label to the strictest. Source titles
 * and evidence are never rendered.
 */
export function spotTexts(sets: CollectibleSet[]): SpotText[] {
  return sets.flatMap((s) =>
    (s.spots ?? []).flatMap((p) =>
      [p.location, ...(p.section === undefined ? [] : [p.section])].map(
        (text) => ({
          where: `spot ${p.id}`,
          text,
          visibleAfter: p.visible_after_mission,
        }),
      ),
    ),
  );
}

/**
 * Problems with the list's size or grade split against the game's 55 (1
 * Platinum, 2 Gold, 6 Silver, 46 Bronze). Not part of parseCurated: a fixture
 * has far fewer trophies. The real-data test runs it.
 */
export function trophyCountIssues(trophies: Trophy[]): string[] {
  const total = Object.values(TROPHY_GRADE_COUNTS).reduce((a, b) => a + b, 0);
  const issues: string[] = [];
  if (trophies.length !== total) {
    issues.push(`expected ${total} trophies, found ${trophies.length}`);
  }
  for (const grade of TROPHY_GRADES) {
    const found = trophies.filter((t) => t.grade === grade).length;
    if (found !== TROPHY_GRADE_COUNTS[grade]) {
      issues.push(
        `expected ${TROPHY_GRADE_COUNTS[grade]} ${grade}, found ${found}`,
      );
    }
  }
  return issues;
}

function duplicates(values: string[]): string[] {
  return [...new Set(values.filter((v, i) => values.indexOf(v) !== i))];
}

/**
 * The alias rules of an item, optional mission or POI (ADR 0020): each alias
 * has a letter or digit after search's normalisation, is unique within the
 * entry and is not the entry's own title or name. The same alias on two
 * entries is allowed.
 */
function aliasIssues(
  where: string,
  own: { kind: "title" | "name"; text: string },
  aliases: readonly string[] | undefined,
): string[] {
  const issues: string[] = [];
  const seen = new Set<string>();
  for (const alias of aliases ?? []) {
    const key = normalize(alias);
    if (key === "") {
      issues.push(`${where} has alias "${alias}" with no letters or digits`);
    } else if (key === normalize(own.text)) {
      issues.push(`${where} has alias "${alias}" equal to its own ${own.kind}`);
    } else if (seen.has(key)) {
      issues.push(`${where} has alias "${alias}" more than once`);
    }
    seen.add(key);
  }
  return issues;
}

/**
 * The title word rules of a main or optional mission (ADR 0002, amended
 * 2026-12-20): each word has a letter or digit, occurs in the mission's own
 * title as whole words (same normalisation as the text rules), is not the whole
 * title (the title is banned already) and is unique within the mission.
 */
function titleWordIssues(
  where: string,
  title: string,
  words: readonly string[] | undefined,
): string[] {
  const issues: string[] = [];
  const seen = new Set<string>();
  const ownTitle = normalizeAreaName(title);
  for (const word of words ?? []) {
    const key = normalizeAreaName(word);
    if (key === "") {
      issues.push(
        `${where} has title word "${word}" with no letters or digits`,
      );
    } else if (key === ownTitle) {
      issues.push(`${where} has title word "${word}" equal to its whole title`);
    } else if (!` ${ownTitle} `.includes(` ${key} `)) {
      issues.push(
        `${where} has title word "${word}" which is not in its title`,
      );
    } else if (seen.has(key)) {
      issues.push(`${where} has title word "${word}" more than once`);
    }
    seen.add(key);
  }
  return issues;
}

/**
 * Validates every file, then the rules that span files, and returns the data
 * with derived order. Throws one CuratedValidationError listing every issue.
 */
export function parseCurated(raw: CuratedRaw): CuratedData {
  const issues: string[] = [];

  const missionsFile = missionsFileSchema.safeParse(raw.missions);
  if (!missionsFile.success) {
    issues.push(...schemaIssues("missions.yaml", missionsFile.error));
  }
  const gatesFile = gatesFileSchema.safeParse(raw.gates);
  if (!gatesFile.success) {
    issues.push(...schemaIssues("gates.yaml", gatesFile.error));
  }
  const areasFile = areasFileSchema.safeParse(raw.areas);
  if (!areasFile.success) {
    issues.push(...schemaIssues("areas.yaml", areasFile.error));
  }
  const trainingFile = trainingFileSchema.safeParse(raw.training);
  if (!trainingFile.success) {
    issues.push(...schemaIssues("training.yaml", trainingFile.error));
  }
  const poisFile = poisFileSchema.safeParse(raw.pois);
  if (!poisFile.success) {
    issues.push(...schemaIssues("pois.yaml", poisFile.error));
  }
  const trophiesFile = trophiesFileSchema.safeParse(raw.trophies);
  if (!trophiesFile.success) {
    issues.push(...schemaIssues("trophies.yaml", trophiesFile.error));
  }
  const collectiblesFile = collectiblesFileSchema.safeParse(raw.collectibles);
  if (!collectiblesFile.success) {
    issues.push(...schemaIssues("collectibles.yaml", collectiblesFile.error));
  }
  const romanceFile = romanceFileSchema.safeParse(raw.romance);
  if (!romanceFile.success) {
    issues.push(...schemaIssues("romance.yaml", romanceFile.error));
  }
  const profileFile = criminalProfileFileSchema.safeParse(raw.criminalProfile);
  if (!profileFile.success) {
    issues.push(...schemaIssues("criminal-profile.yaml", profileFile.error));
  }
  const itemFiles: [string, RawItem[]][] = [];
  for (const [name, content] of Object.entries(raw.itemFiles).sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    const file = `items/${name}.yaml`;
    const parsed = itemsFileSchema.safeParse(content);
    if (parsed.success) itemFiles.push([name, parsed.data.items]);
    else issues.push(...schemaIssues(file, parsed.error));
  }
  if (
    !missionsFile.success ||
    !gatesFile.success ||
    !areasFile.success ||
    !trainingFile.success ||
    !poisFile.success ||
    !trophiesFile.success ||
    !collectiblesFile.success ||
    !romanceFile.success ||
    !profileFile.success ||
    issues.length > 0
  ) {
    throw new CuratedValidationError(issues);
  }

  const { chapters } = missionsFile.data;
  const allMissions = missionsFile.data.missions;
  const missions = allMissions.filter((m) => m.kind === "main");
  const optionals = allMissions.filter((m) => m.kind !== "main");
  const gates = gatesFile.data.gates;
  const areas = areasFile.data.areas.map(withoutAreaBackground);
  const items = itemFiles.flatMap(([, list]) => list.map(withoutBackground));
  const training: Training = {
    rules: trainingFile.data.rules.map(withoutEvidence),
    challenges: trainingFile.data.challenges.map(withoutEvidence),
  };
  const pois: Poi[] = poisFile.data.pois.map(withoutEvidence);
  const rawTrophies = trophiesFile.data.trophies;
  const trophies: Trophy[] = rawTrophies.map(withoutEvidence);
  const collectibles: CollectibleSet[] = collectiblesFile.data.sets.map(
    (set) => {
      const { spots, ...rest } = withoutEvidence(set);
      return spots === undefined
        ? rest
        : { ...rest, spots: spots.map(withoutEvidence) };
    },
  );
  const romance: Romance = {
    levels: romanceFile.data.levels.map(withoutEvidence),
    raises: romanceFile.data.raises.map(withoutEvidence),
    lowers: romanceFile.data.lowers.map(withoutEvidence),
    stakes: withoutEvidence(romanceFile.data.stakes),
  };
  const criminalProfile: CriminalProfile = {
    tiers: profileFile.data.tiers.map(withoutEvidence),
  };

  const chapterIndex = new Map(chapters.map((c, i) => [c.slug, i]));
  const missionOrder = new Map(missions.map((m, i) => [m.slug, i + 1]));
  const optionalBySlug = new Map(optionals.map((m) => [m.slug, m]));
  const gateOrder = new Map(
    gates.map((g) => [g.mission, missionOrder.get(g.mission)]),
  );

  for (const d of duplicates(chapters.map((c) => c.slug))) {
    issues.push(`missions.yaml: duplicate chapter slug "${d}"`);
  }
  for (const d of duplicates(allMissions.map((m) => m.slug))) {
    issues.push(`missions.yaml: duplicate mission slug "${d}"`);
  }
  for (const d of duplicates(gates.map((g) => g.mission))) {
    issues.push(`gates.yaml: duplicate gate "${d}"`);
  }
  for (const d of duplicates(areas.map((a) => a.slug))) {
    issues.push(`areas.yaml: duplicate area slug "${d}"`);
  }
  for (const d of duplicates(items.map((i) => i.id))) {
    issues.push(`items: duplicate item id "${d}"`);
  }
  // item_checks stores item ids and optional mission slugs under one key.
  const missionSlugs = new Set(allMissions.map((m) => m.slug));
  for (const item of items) {
    if (missionSlugs.has(item.id)) {
      issues.push(`items: item id "${item.id}" is also a mission slug`);
    }
  }

  for (const d of duplicates(training.rules.map((r) => r.stat))) {
    issues.push(`training.yaml: duplicate rule for stat "${d}"`);
  }
  for (const d of duplicates(training.challenges.map((c) => c.id))) {
    issues.push(`training.yaml: duplicate challenge id "${d}"`);
  }
  // A challenge tick is stored in item_checks under the challenge id, the same
  // key space as item ids and optional mission slugs.
  const itemIds = new Set(items.map((i) => i.id));
  for (const c of training.challenges) {
    if (itemIds.has(c.id)) {
      issues.push(`training.yaml: challenge id "${c.id}" is also an item id`);
    }
    if (missionSlugs.has(c.id)) {
      issues.push(
        `training.yaml: challenge id "${c.id}" is also a mission slug`,
      );
    }
  }

  for (const d of duplicates(trophies.map((t) => t.id))) {
    issues.push(`trophies.yaml: duplicate trophy id "${d}"`);
  }
  // A trophy tick is stored in item_checks under the trophy id, the same key
  // space as item ids, optional mission slugs and challenge ids.
  const challengeIds = new Set(training.challenges.map((c) => c.id));
  for (const t of trophies) {
    if (itemIds.has(t.id)) {
      issues.push(`trophies.yaml: trophy id "${t.id}" is also an item id`);
    }
    if (missionSlugs.has(t.id)) {
      issues.push(`trophies.yaml: trophy id "${t.id}" is also a mission slug`);
    }
    if (challengeIds.has(t.id)) {
      issues.push(`trophies.yaml: trophy id "${t.id}" is also a challenge id`);
    }
  }

  for (const d of duplicates(collectibles.map((s) => s.id))) {
    issues.push(`collectibles.yaml: duplicate set id "${d}"`);
  }
  // counts live in collectible_counts, but a set id still shares one id space
  // with items, missions, challenges and trophies (isTickable, isSetCountable).
  const trophyIds = new Set(trophies.map((t) => t.id));
  for (const s of collectibles) {
    if (itemIds.has(s.id)) {
      issues.push(`collectibles.yaml: set id "${s.id}" is also an item id`);
    }
    if (missionSlugs.has(s.id)) {
      issues.push(`collectibles.yaml: set id "${s.id}" is also a mission slug`);
    }
    if (challengeIds.has(s.id)) {
      issues.push(`collectibles.yaml: set id "${s.id}" is also a challenge id`);
    }
    if (trophyIds.has(s.id)) {
      issues.push(`collectibles.yaml: set id "${s.id}" is also a trophy id`);
    }
  }

  for (const d of duplicates(pois.map((p) => p.id))) {
    issues.push(`pois.yaml: duplicate poi id "${d}"`);
  }
  // A discovery POI is marked found by id (ADR 0018), so a POI id shares one id
  // space with items, missions, challenges, trophies and collectible sets.
  const setIds = new Set(collectibles.map((s) => s.id));
  // An item's or optional mission's related collections must be sets (ADR 0023).
  const collectionIssues = (
    where: string,
    ids: readonly string[] | undefined,
  ): string[] =>
    (ids ?? [])
      .filter((id) => !setIds.has(id))
      .map((id) => `${where} has unknown collection "${id}"`);
  for (const p of pois) {
    if (itemIds.has(p.id)) {
      issues.push(`pois.yaml: poi id "${p.id}" is also an item id`);
    }
    if (missionSlugs.has(p.id)) {
      issues.push(`pois.yaml: poi id "${p.id}" is also a mission slug`);
    }
    if (challengeIds.has(p.id)) {
      issues.push(`pois.yaml: poi id "${p.id}" is also a challenge id`);
    }
    if (trophyIds.has(p.id)) {
      issues.push(`pois.yaml: poi id "${p.id}" is also a trophy id`);
    }
    if (setIds.has(p.id)) {
      issues.push(`pois.yaml: poi id "${p.id}" is also a set id`);
    }
  }

  // A spot tick is stored in item_checks under the spot's id (ADR 0023), so a
  // spot id shares one id space with everything above, and with the other spots.
  const spotList = collectibles.flatMap((s) => s.spots ?? []);
  for (const d of duplicates(spotList.map((p) => p.id))) {
    issues.push(`collectibles.yaml: duplicate spot id "${d}"`);
  }
  const poiIds = new Set(pois.map((p) => p.id));
  for (const p of spotList) {
    const clashes: [boolean, string][] = [
      [itemIds.has(p.id), "an item id"],
      [missionSlugs.has(p.id), "a mission slug"],
      [challengeIds.has(p.id), "a challenge id"],
      [trophyIds.has(p.id), "a trophy id"],
      [setIds.has(p.id), "a set id"],
      [poiIds.has(p.id), "a poi id"],
    ];
    for (const [clash, what] of clashes) {
      if (clash) {
        issues.push(`collectibles.yaml: spot id "${p.id}" is also ${what}`);
      }
    }
  }
  const spotIds = new Set(spotList.map((p) => p.id));

  // Every romance.yaml and criminal-profile.yaml id shares the same id space
  // (ADR 0019): within its file, across the two files and against everything
  // above. Their entries are not ticked or marked, but an id never names two
  // things.
  const guidanceIds: [file: string, id: string][] = [
    ...[
      ...romance.levels,
      ...romance.raises,
      ...romance.lowers,
      romance.stakes,
    ].map((e): [string, string] => ["romance.yaml", e.id]),
    ...criminalProfile.tiers.map((t): [string, string] => [
      "criminal-profile.yaml",
      t.id,
    ]),
  ];
  for (const file of ["romance.yaml", "criminal-profile.yaml"]) {
    const own = guidanceIds.filter(([f]) => f === file).map(([, id]) => id);
    for (const d of duplicates(own)) {
      issues.push(`${file}: duplicate id "${d}"`);
    }
  }
  const romanceIds = new Set(
    guidanceIds.filter(([f]) => f === "romance.yaml").map(([, id]) => id),
  );
  const profileIds = new Set(
    guidanceIds.filter(([f]) => f !== "romance.yaml").map(([, id]) => id),
  );
  for (const [file, id] of guidanceIds) {
    const clashes: [boolean, string][] = [
      [itemIds.has(id), "an item id"],
      [missionSlugs.has(id), "a mission slug"],
      [challengeIds.has(id), "a challenge id"],
      [trophyIds.has(id), "a trophy id"],
      [setIds.has(id), "a set id"],
      [poiIds.has(id), "a poi id"],
      [spotIds.has(id), "a spot id"],
      [file !== "romance.yaml" && romanceIds.has(id), "a romance id"],
      [file === "romance.yaml" && profileIds.has(id), "a profile id"],
    ];
    for (const [clash, what] of clashes) {
      if (clash) issues.push(`${file}: id "${id}" is also ${what}`);
    }
  }

  const guidanceEntries: [where: string, mission: string][] = [
    ...romance.levels.map((e): [string, string] => [
      `romance.yaml: level "${e.id}"`,
      e.visible_after_mission,
    ]),
    ...romance.raises.map((e): [string, string] => [
      `romance.yaml: raise "${e.id}"`,
      e.visible_after_mission,
    ]),
    ...romance.lowers.map((e): [string, string] => [
      `romance.yaml: lower "${e.id}"`,
      e.visible_after_mission,
    ]),
    [
      `romance.yaml: stakes "${romance.stakes.id}"`,
      romance.stakes.visible_after_mission,
    ],
    ...criminalProfile.tiers.map((t): [string, string] => [
      `criminal-profile.yaml: tier "${t.id}"`,
      t.visible_after_mission,
    ]),
  ];
  for (const [where, mission] of guidanceEntries) {
    if (!missionOrder.has(mission)) {
      issues.push(`${where} has unknown visible_after_mission "${mission}"`);
    }
  }

  {
    const { stakes } = romance;
    const where = `romance.yaml: stakes "${stakes.id}"`;
    const visible = missionOrder.get(stakes.visible_after_mission);
    const gate = gateOrder.get(stakes.before_gate);
    if (gate === undefined) {
      issues.push(
        `${where} has before_gate "${stakes.before_gate}" which is not a gate`,
      );
    } else if (visible !== undefined) {
      const first = gates
        .map((g) => g.mission)
        .filter((m) => (missionOrder.get(m) as number) >= visible)
        .sort(
          (a, b) =>
            (missionOrder.get(a) as number) - (missionOrder.get(b) as number),
        )[0];
      if (first !== stakes.before_gate) {
        issues.push(
          `${where} has before_gate "${stakes.before_gate}" but the first gate at or after "${stakes.visible_after_mission}" is ${first === undefined ? "none" : `"${first}"`}`,
        );
      }
    }
    if (stakes.lost_at_mission !== undefined) {
      const lost = missionOrder.get(stakes.lost_at_mission);
      if (lost === undefined) {
        issues.push(
          `${where} has unknown lost_at_mission "${stakes.lost_at_mission}"`,
        );
      } else {
        if (visible !== undefined && lost < visible) {
          issues.push(
            `${where} is lost before it becomes visible (lost_at_mission < visible_after_mission)`,
          );
        }
        if (gate !== undefined && lost > gate) {
          issues.push(
            `${where} is lost after its before_gate (lost_at_mission > before_gate)`,
          );
        }
      }
    }
  }

  let previousChapter = -1;
  for (const m of missions) {
    const index = chapterIndex.get(m.chapter);
    if (index === undefined) {
      issues.push(
        `missions.yaml: mission "${m.slug}" has unknown chapter "${m.chapter}"`,
      );
      continue;
    }
    if (index < previousChapter) {
      issues.push(
        `missions.yaml: mission "${m.slug}" is out of chapter order (chapter "${m.chapter}" must be contiguous and in chapter order)`,
      );
    }
    previousChapter = Math.max(previousChapter, index);
  }
  for (const o of optionals) {
    if (!chapterIndex.has(o.chapter)) {
      issues.push(
        `missions.yaml: mission "${o.slug}" has unknown chapter "${o.chapter}"`,
      );
    }
  }
  for (const c of chapters) {
    if (!missions.some((m) => m.chapter === c.slug)) {
      issues.push(`missions.yaml: chapter "${c.slug}" has no missions`);
    }
  }

  for (const g of gates) {
    if (!missionOrder.has(g.mission)) {
      issues.push(`gates.yaml: gate mission "${g.mission}" is not a mission`);
    }
  }

  const lastGateOrder = Math.max(
    0,
    ...gates.map((g) => missionOrder.get(g.mission) ?? 0),
  );
  const resolved = new Map<
    string,
    { anchor: string; closesOrder: number | null }
  >();
  for (const o of optionals) {
    const where = `missions.yaml: optional mission "${o.slug}"`;
    issues.push(
      ...aliasIssues(where, { kind: "title", text: o.title }, o.aliases),
      ...titleWordIssues(where, o.title, o.title_words),
      ...collectionIssues(where, o.collections),
    );
    const closesAt = o.closes_at as string;
    let closesOrder: number | null = null;
    let closesValid = true;
    if (closesAt !== "never") {
      closesOrder = missionOrder.get(closesAt) ?? null;
      if (closesOrder === null) {
        closesValid = false;
        issues.push(
          optionalBySlug.has(closesAt)
            ? `${where} has closes_at "${closesAt}" which is an optional mission; it must be a main mission or "never"`
            : `${where} has unknown closes_at "${closesAt}"`,
        );
      } else if (closesOrder > lastGateOrder) {
        issues.push(
          `${where} has closes_at "${closesAt}" which is after the last gate; add a gate or use "never"`,
        );
      }
    }

    let next = o.opens_after as string;
    const seen = new Set([o.slug]);
    let anchor: string | null = null;
    for (;;) {
      if (missionOrder.has(next)) {
        anchor = next;
        break;
      }
      const link = optionalBySlug.get(next);
      if (!link) {
        issues.push(`${where} has unknown opens_after "${next}"`);
        break;
      }
      if (seen.has(link.slug)) {
        issues.push(`${where} has an opens_after cycle (via "${link.slug}")`);
        break;
      }
      seen.add(link.slug);
      next = link.opens_after as string;
    }
    if (anchor === null) continue;
    const anchorOrder = missionOrder.get(anchor) as number;
    if (closesValid && closesOrder !== null && anchorOrder > closesOrder) {
      issues.push(
        `${where} has opens_after "${o.opens_after}" which is later than closes_at "${closesAt}"`,
      );
    }
    resolved.set(o.slug, { anchor, closesOrder });
  }

  const areaBySlug = new Map(areas.map((a) => [a.slug, a]));
  const areaOrder = new Map<string, number>();
  const claimed = new Map<string, string>();
  for (const a of areas) {
    const where = `areas.yaml: area "${a.slug}"`;
    const visible = missionOrder.get(a.visible_after_mission);
    if (visible === undefined) {
      issues.push(
        `${where} has unknown visible_after_mission "${a.visible_after_mission}"`,
      );
    } else if (!areaOrder.has(a.slug)) {
      areaOrder.set(a.slug, visible);
    }
    // Names and aliases are matched as whole words, so they must be unique
    // under the same normalisation across every area.
    const variants: [string, string][] = [
      ["name", a.name],
      ...(a.aliases ?? []).map((v): [string, string] => ["alias", v]),
    ];
    for (const [kind, value] of variants) {
      const key = normalizeAreaName(value);
      if (key === "") {
        issues.push(
          `${where} has ${kind} "${value}" with no letters or digits`,
        );
        continue;
      }
      const owner = claimed.get(key);
      if (owner === undefined) claimed.set(key, a.slug);
      else {
        issues.push(
          `${where} has ${kind} "${value}" already used by area "${owner}"`,
        );
      }
    }
  }
  for (const a of areas) {
    const where = `areas.yaml: area "${a.slug}"`;
    if (a.parent === undefined) {
      if (a.kind === "region") {
        issues.push(`${where} is a region and needs a parent county`);
      } else if (a.kind === "district") {
        issues.push(`${where} is a district and needs a parent`);
      }
      continue;
    }
    const parent = areaBySlug.get(a.parent);
    if (a.parent === a.slug) {
      issues.push(`${where} is its own parent`);
    } else if (parent === undefined) {
      issues.push(`${where} has unknown parent "${a.parent}"`);
    } else {
      if (a.kind === "county") {
        issues.push(`${where} is a county and has no parent`);
      } else if (a.kind === "region" && parent.kind !== "county") {
        issues.push(
          `${where} is a region whose parent "${a.parent}" is not a county`,
        );
      } else if (a.kind === "district" && parent.kind === "district") {
        issues.push(
          `${where} is a district whose parent "${a.parent}" is a district (districts don't nest)`,
        );
      }
      const own = areaOrder.get(a.slug);
      const theirs = areaOrder.get(a.parent);
      if (own !== undefined && theirs !== undefined && own < theirs) {
        issues.push(`${where} is visible before its parent "${a.parent}"`);
      }
    }
  }

  for (const o of optionals) {
    if (o.area === undefined) continue;
    const where = `missions.yaml: optional mission "${o.slug}"`;
    if (!areaBySlug.has(o.area)) {
      issues.push(`${where} has unknown area "${o.area}"`);
      continue;
    }
    const anchor = resolved.get(o.slug)?.anchor;
    const anchorOrder =
      anchor === undefined ? undefined : missionOrder.get(anchor);
    const visible = areaOrder.get(o.area);
    if (
      anchorOrder !== undefined &&
      visible !== undefined &&
      visible > anchorOrder
    ) {
      issues.push(
        `${where} has area "${o.area}" which becomes visible after its anchor "${anchor}"`,
      );
    }
  }

  const poiById = new Map(pois.map((p) => [p.id, p]));
  for (const [name, list] of itemFiles) {
    for (const item of list) {
      const where = `items/${name}.yaml: item "${item.id}"`;
      issues.push(
        ...aliasIssues(
          where,
          { kind: "title", text: item.title },
          item.aliases,
        ),
        ...collectionIssues(where, item.collections),
      );
      if (item.before_gate !== name) {
        issues.push(
          `${where} has before_gate "${item.before_gate}"; items in this file must use "${name}"`,
        );
      }
      if (!gateOrder.has(item.before_gate)) {
        issues.push(
          `${where} has before_gate "${item.before_gate}" which is not a gate`,
        );
      }
      const visible = missionOrder.get(item.visible_after_mission);
      if (visible === undefined) {
        issues.push(
          `${where} has unknown visible_after_mission "${item.visible_after_mission}"`,
        );
      }
      const lost =
        item.lost_at_mission === undefined
          ? undefined
          : missionOrder.get(item.lost_at_mission);
      if (item.lost_at_mission !== undefined && lost === undefined) {
        issues.push(
          `${where} has unknown lost_at_mission "${item.lost_at_mission}"`,
        );
      }
      if (item.area !== undefined) {
        const areaVisible = areaOrder.get(item.area);
        if (!areaBySlug.has(item.area)) {
          issues.push(`${where} has unknown area "${item.area}"`);
        } else if (
          visible !== undefined &&
          areaVisible !== undefined &&
          areaVisible > visible
        ) {
          issues.push(
            `${where} has area "${item.area}" which becomes visible after the item (area visible_after_mission > item visible_after_mission)`,
          );
        }
      }
      if (item.poi !== undefined) {
        const target = poiById.get(item.poi);
        if (target === undefined) {
          issues.push(`${where} has unknown poi "${item.poi}"`);
        } else {
          if (item.area !== undefined) {
            issues.push(
              `${where} has both poi and area; the area comes from the poi`,
            );
          }
          const poiVisible = missionOrder.get(target.visible_after_mission);
          if (
            visible !== undefined &&
            poiVisible !== undefined &&
            visible < poiVisible
          ) {
            issues.push(
              `${where} becomes visible before its poi "${item.poi}" (item visible_after_mission < poi visible_after_mission)`,
            );
          }
        }
      }
      const gate = gateOrder.get(item.before_gate);
      if (visible !== undefined && lost !== undefined && lost < visible) {
        issues.push(
          `${where} is lost before it becomes visible (lost_at_mission < visible_after_mission)`,
        );
      }
      if (visible !== undefined && gate !== undefined && visible > gate) {
        issues.push(
          `${where} becomes visible after its gate (visible_after_mission > gate)`,
        );
      }
      if (lost !== undefined && gate !== undefined && lost > gate) {
        issues.push(`${where} is lost after its gate (lost_at_mission > gate)`);
      }
    }
  }

  const trainingEntries: [string, RawRule | RawChallenge][] = [
    ...training.rules.map((r): [string, RawRule] => [`rule "${r.stat}"`, r]),
    ...training.challenges.map((c): [string, RawChallenge] => [
      `challenge "${c.id}"`,
      c,
    ]),
  ];
  for (const [label, entry] of trainingEntries) {
    const where = `training.yaml: ${label}`;
    const visible = missionOrder.get(entry.visible_after_mission);
    if (visible === undefined) {
      issues.push(
        `${where} has unknown visible_after_mission "${entry.visible_after_mission}"`,
      );
    }
    if (entry.area !== undefined) {
      const areaVisible = areaOrder.get(entry.area);
      if (!areaBySlug.has(entry.area)) {
        issues.push(`${where} has unknown area "${entry.area}"`);
      } else if (
        visible !== undefined &&
        areaVisible !== undefined &&
        areaVisible > visible
      ) {
        issues.push(
          `${where} has area "${entry.area}" which becomes visible after the entry (area visible_after_mission > entry visible_after_mission)`,
        );
      }
    }
  }
  for (const p of pois) {
    const where = `pois.yaml: poi "${p.id}"`;
    issues.push(
      ...aliasIssues(where, { kind: "name", text: p.name }, p.aliases),
    );
    if (p.kind === "shop" && p.subtype === undefined) {
      issues.push(`${where} is a shop and needs a subtype`);
    }
    if (p.kind !== "shop" && p.subtype !== undefined) {
      issues.push(`${where} has a subtype but is not a shop`);
    }
    if (p.kind === "training") {
      if (p.stats === undefined || p.stats.length === 0) {
        issues.push(`${where} is a training place and needs stats`);
      }
      if (p.fee === undefined) {
        issues.push(`${where} is a training place and needs a fee`);
      }
    }
    for (const d of duplicates(p.stats ?? [])) {
      issues.push(`${where} lists stat "${d}" twice`);
    }
    const visible = missionOrder.get(p.visible_after_mission);
    if (visible === undefined) {
      issues.push(
        `${where} has unknown visible_after_mission "${p.visible_after_mission}"`,
      );
    }
    const areaVisible = areaOrder.get(p.area);
    if (!areaBySlug.has(p.area)) {
      issues.push(`${where} has unknown area "${p.area}"`);
    } else if (
      visible !== undefined &&
      areaVisible !== undefined &&
      areaVisible > visible
    ) {
      issues.push(
        `${where} has area "${p.area}" which becomes visible after the POI (area visible_after_mission > POI visible_after_mission)`,
      );
    }
    if (p.lost_at_mission === undefined) continue;
    const lost = missionOrder.get(p.lost_at_mission);
    if (lost === undefined) {
      issues.push(
        `${where} has unknown lost_at_mission "${p.lost_at_mission}"`,
      );
    } else if (visible !== undefined && lost < visible) {
      issues.push(
        `${where} is lost before it becomes visible (lost_at_mission < visible_after_mission)`,
      );
    }
  }

  const chapterByName = new Map(
    chapters.map((c) => [normalizeAreaName(c.title), c]),
  );
  for (const t of trophies) {
    const where = `trophies.yaml: trophy "${t.id}"`;
    const visible = missionOrder.get(t.visible_after_mission);
    if (visible === undefined) {
      issues.push(
        `${where} has unknown visible_after_mission "${t.visible_after_mission}"`,
      );
    }
    for (const d of duplicates(t.links)) {
      issues.push(`${where} lists link "${d}" twice`);
    }
    for (const link of t.links) {
      if (missionOrder.has(link)) {
        issues.push(
          `${where} has link "${link}" which is a main mission; a link is an item id or an optional mission slug`,
        );
      } else if (!itemIds.has(link) && !optionalBySlug.has(link)) {
        issues.push(`${where} has unknown link "${link}"`);
      }
    }
    // A chapter trophy is named after a chapter, so it may not show before
    // that chapter's first mission (the chapter-name rule, ADR 0002).
    const chapter = chapterByName.get(normalizeAreaName(t.name));
    const first = chapter && missions.find((m) => m.chapter === chapter.slug);
    if (chapter && first && visible !== undefined) {
      if (visible < (missionOrder.get(first.slug) as number)) {
        issues.push(
          `${where} is named after chapter "${chapter.slug}" but becomes visible before its first mission "${first.slug}"`,
        );
      }
    }
  }

  for (const s of collectibles) {
    const where = `collectibles.yaml: set "${s.id}"`;
    const visible = missionOrder.get(s.visible_after_mission);
    if (visible === undefined) {
      issues.push(
        `${where} has unknown visible_after_mission "${s.visible_after_mission}"`,
      );
    }
    if (s.area !== undefined) {
      const areaVisible = areaOrder.get(s.area);
      if (!areaBySlug.has(s.area)) {
        issues.push(`${where} has unknown area "${s.area}"`);
      } else if (
        visible !== undefined &&
        areaVisible !== undefined &&
        areaVisible > visible
      ) {
        issues.push(
          `${where} has area "${s.area}" which becomes visible after the set (area visible_after_mission > set visible_after_mission)`,
        );
      }
    }
    if (s.trophy !== undefined && s.trophy_target === undefined) {
      issues.push(`${where} has a trophy but no trophy_target`);
    }
    if (s.trophy === undefined && s.trophy_target !== undefined) {
      issues.push(`${where} has a trophy_target but no trophy`);
    }
    if (s.trophy !== undefined && !trophyIds.has(s.trophy)) {
      issues.push(`${where} has unknown trophy "${s.trophy}"`);
    }
    if (s.trophy_target !== undefined && s.trophy_target > s.total) {
      issues.push(
        `${where} has trophy_target ${s.trophy_target} above its total ${s.total}`,
      );
    }
    if (s.completion_target !== undefined && s.completion_target >= s.total) {
      issues.push(
        `${where} has completion_target ${s.completion_target} which is not below its total ${s.total}`,
      );
    }
    const spotsOf = s.spots ?? [];
    const sectioned = spotsOf.filter((p) => p.section !== undefined);
    if (sectioned.length > 0 && sectioned.length < spotsOf.length) {
      issues.push(
        `${where} has spots with and without a section; give every spot one or none`,
      );
    }
    if (s.counts === "sections") {
      const bare = spotsOf.find((p) => p.section === undefined);
      if (bare !== undefined) {
        issues.push(
          `${where} counts sections but spot "${bare.id}" has no section`,
        );
      }
      const sections = distinctSections(spotsOf).length;
      if (sections > s.total) {
        issues.push(
          `${where} lists ${sections} sections, more than its total ${s.total}`,
        );
      }
    } else if (spotsOf.length > s.total) {
      issues.push(
        `${where} lists ${spotsOf.length} spots, more than its total ${s.total}`,
      );
    }
    // A spot is never visible before its set or its area (ADR 0023).
    for (const p of s.spots ?? []) {
      const at = `${where} spot "${p.id}"`;
      const spotVisible = missionOrder.get(p.visible_after_mission);
      if (spotVisible === undefined) {
        issues.push(
          `${at} has unknown visible_after_mission "${p.visible_after_mission}"`,
        );
      } else if (visible !== undefined && spotVisible < visible) {
        issues.push(
          `${at} becomes visible before its set (spot visible_after_mission < set visible_after_mission)`,
        );
      }
      const words = p.location.split(/\s+/).filter(Boolean).length;
      if (words > SPOT_LOCATION_MAX_WORDS) {
        issues.push(
          `${at} has a location of ${words} words (at most ${SPOT_LOCATION_MAX_WORDS})`,
        );
      }
      const sectionWords = (p.section ?? "")
        .split(/\s+/)
        .filter(Boolean).length;
      if (sectionWords > SPOT_SECTION_MAX_WORDS) {
        issues.push(
          `${at} has a section of ${sectionWords} words (at most ${SPOT_SECTION_MAX_WORDS})`,
        );
      }
      if (!areaBySlug.has(p.area)) {
        issues.push(`${at} has unknown area "${p.area}"`);
        continue;
      }
      const areaVisible = areaOrder.get(p.area);
      if (
        spotVisible !== undefined &&
        areaVisible !== undefined &&
        areaVisible > spotVisible
      ) {
        issues.push(
          `${at} has area "${p.area}" which becomes visible after the spot (area visible_after_mission > spot visible_after_mission)`,
        );
      }
    }
  }

  // A main mission's aliases (ADR 0020, amended 2026-12-04). Whole-word text
  // rules name a mission by title or alias, so each must be unique among the
  // main missions' titles and aliases under the area-name normalisation.
  const missionNames = new Map<string, string>();
  for (const m of missions) {
    missionNames.set(normalizeAreaName(m.title), m.slug);
  }
  for (const m of missions) {
    const where = `missions.yaml: mission "${m.slug}"`;
    issues.push(
      ...aliasIssues(where, { kind: "title", text: m.title }, m.aliases),
      ...titleWordIssues(where, m.title, m.title_words),
    );
    for (const alias of m.aliases ?? []) {
      const key = normalizeAreaName(alias);
      if (key === "" || key === normalizeAreaName(m.title)) continue;
      const owner = missionNames.get(key);
      if (owner !== undefined && owner !== m.slug) {
        issues.push(
          `${where} has alias "${alias}" already used by mission "${owner}"`,
        );
      } else if (owner === undefined) {
        missionNames.set(key, m.slug);
      }
    }
  }

  for (const m of missions) {
    const count = (m.description ?? "").split(/\s+/).filter(Boolean).length;
    if (count > DESCRIPTION_MAX_WORDS) {
      issues.push(
        `missions.yaml: mission "${m.slug}" has a description of ${count} words (at most ${DESCRIPTION_MAX_WORDS})`,
      );
    }
  }

  // Parallel groups (ADR 0022): consecutive, one chapter, 2 or more, no gate.
  const groupMembers = new Map<string, number[]>();
  missions.forEach((m, i) => {
    if (m.parallel_group === undefined) return;
    groupMembers.set(m.parallel_group, [
      ...(groupMembers.get(m.parallel_group) ?? []),
      i,
    ]);
  });
  const laterMembers = new Map<string, string>();
  for (const [group, indexes] of groupMembers) {
    const where = `missions.yaml: parallel group "${group}"`;
    if (indexes.length < 2) {
      issues.push(`${where} has 1 mission; it needs at least 2`);
    }
    if (indexes.some((at, k) => k > 0 && at !== indexes[k - 1] + 1)) {
      issues.push(`${where} is not consecutive in list order`);
    }
    if (new Set(indexes.map((at) => missions[at].chapter)).size > 1) {
      issues.push(`${where} spans more than one chapter`);
    }
    for (const at of indexes) {
      if (gateOrder.has(missions[at].slug)) {
        issues.push(`${where} holds gate "${missions[at].slug}"`);
      }
    }
    for (const at of indexes.slice(1))
      laterMembers.set(missions[at].slug, group);
  }
  // A cutoff on a later member would count down on a mission the player may
  // already have played. It may sit there only when that member is the mission
  // right after the entry's own anchor: "before your next story mission" holds
  // in any order.
  const groupCutoffIssues = (
    where: string,
    field: string,
    target: string | undefined,
    anchor: string | undefined,
    anchorName: string,
  ) => {
    const group = target === undefined ? undefined : laterMembers.get(target);
    const anchorOrder =
      anchor === undefined ? undefined : missionOrder.get(anchor);
    if (group === undefined || anchorOrder === undefined) return;
    if (missionOrder.get(target as string) === anchorOrder + 1) return;
    issues.push(
      `${where} has ${field} "${target}", a later mission of parallel group "${group}"; use the group's first mission, or the mission right after its ${anchorName}`,
    );
  };
  for (const [name, list] of itemFiles) {
    for (const item of list) {
      groupCutoffIssues(
        `items/${name}.yaml: item "${item.id}"`,
        "lost_at_mission",
        item.lost_at_mission,
        item.visible_after_mission,
        "visible_after_mission",
      );
    }
  }
  for (const p of pois) {
    groupCutoffIssues(
      `pois.yaml: poi "${p.id}"`,
      "lost_at_mission",
      p.lost_at_mission,
      p.visible_after_mission,
      "visible_after_mission",
    );
  }
  groupCutoffIssues(
    `romance.yaml: stakes "${romance.stakes.id}"`,
    "lost_at_mission",
    romance.stakes.lost_at_mission,
    romance.stakes.visible_after_mission,
    "visible_after_mission",
  );
  for (const o of optionals) {
    groupCutoffIssues(
      `missions.yaml: optional mission "${o.slug}"`,
      "closes_at",
      o.closes_at,
      resolved.get(o.slug)?.anchor,
      "opens_after anchor",
    );
  }

  if (issues.length > 0) throw new CuratedValidationError(issues);

  const chapterOrders = new Map<string, number>();
  const derivedMissions: Mission[] = missions.map((m, i) => {
    const chapterOrder = (chapterOrders.get(m.chapter) ?? 0) + 1;
    chapterOrders.set(m.chapter, chapterOrder);
    return {
      slug: m.slug,
      title: m.title,
      chapter: m.chapter,
      order: i + 1,
      chapterOrder,
      description: m.description ?? null,
      ...(m.aliases === undefined ? {} : { aliases: m.aliases }),
      ...(m.title_words === undefined ? {} : { titleWords: m.title_words }),
      parallelGroup: m.parallel_group ?? null,
    };
  });
  const derivedOptionals: OptionalMission[] = optionals
    .map((o) => {
      const { anchor, closesOrder } = resolved.get(o.slug) as {
        anchor: string;
        closesOrder: number | null;
      };
      return {
        slug: o.slug,
        title: o.title,
        kind: o.kind as OptionalMission["kind"],
        chapter: o.chapter,
        character: o.character as Character,
        ...(o.note === undefined ? {} : { note: o.note }),
        ...(o.aliases === undefined ? {} : { aliases: o.aliases }),
        ...(o.title_words === undefined ? {} : { titleWords: o.title_words }),
        ...(o.collections === undefined ? {} : { collections: o.collections }),
        ...(o.area === undefined ? {} : { area: o.area }),
        ...(o.romance === undefined ? {} : { romance: o.romance }),
        sources: o.sources as Source[],
        opensAnchor: anchor,
        opensOrder: missionOrder.get(anchor) as number,
        closesAt: o.closes_at as string,
        closesOrder,
      };
    })
    .sort((a, b) => a.opensOrder - b.opensOrder);
  return {
    chapters: chapters.map((c, i) => ({
      ...c,
      order: i + 1,
      missionCount: chapterOrders.get(c.slug) ?? 0,
    })),
    missions: derivedMissions,
    optionalMissions: derivedOptionals,
    gates: gates
      .map((g) => ({ ...g, order: missionOrder.get(g.mission) as number }))
      .sort((a, b) => a.order - b.order),
    // A linked item takes its area from its POI (ADR 0018), so the Map and the
    // item sheet place it with no lookup of their own.
    items: items.map((item) =>
      item.poi === undefined
        ? item
        : { ...item, area: poiById.get(item.poi)?.area },
    ),
    areas,
    training,
    pois,
    trophies,
    collectibles,
    romance,
    criminalProfile,
  };
}
