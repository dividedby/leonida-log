import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import {
  COLLECTIBLE_GROUPS,
  collectibleTexts,
  normalizeAreaName,
  POI_KINDS,
  poiTexts,
  profileTexts,
  romanceTexts,
  spotTexts,
  trainingTexts,
  trophyCountIssues,
  trophyTexts,
} from "./curated";
import { CURATED_DIR, loadCurated } from "./curated-load";
import {
  collectibleChapterNameLeaks,
  collectibleMissionTitleLeaks,
  collectibleTrophyNameLeaks,
} from "./collectible-text";
import { gateOptionals, safeToLeave } from "./gates";
import { areaSheetLockWords } from "./map-text";
import { areaTextLeaks } from "./area-text";
import {
  descriptionLeaks,
  descriptionNearCopies,
  missionSearchTextLeaks,
} from "./description-text";
import {
  itemChapterNameLeaks,
  itemMissionTitleLeaks,
  itemOptionalNameLeaks,
  itemTitleLeaks,
  itemTrophyNameLeaks,
  missionNames,
  namesTitle,
  optionalChapterNameLeaks,
  optionalMissionOptionalNameLeaks,
  optionalMissionTitleLeaks,
  optionalTrophyNameLeaks,
  titleNames,
} from "./item-text";
import {
  itemPoiNameLeaks,
  optionalPoiNameLeaks,
  poiAliasPoiNameLeaks,
  poiChapterNameLeaks,
  poiMissionTitleLeaks,
  poiTrophyNameLeaks,
} from "./poi-text";
import {
  profileChapterNameLeaks,
  profileMissionTitleLeaks,
  profileTrophyNameLeaks,
} from "./profile-text";
import {
  romanceChapterNameLeaks,
  romanceMissionTitleLeaks,
  romanceTrophyNameLeaks,
} from "./romance-text";
import { sourceNameLeaks } from "./source-text";
import {
  spotChapterNameLeaks,
  spotMissionTitleLeaks,
  spotNearCopies,
  spotPoiNameLeaks,
  spotTrophyNameLeaks,
} from "./spot-text";
import { trainingMissionTitleLeaks } from "./training-text";
import {
  trophyChapterNameLeaks,
  trophyMissionTitleLeaks,
  trophyNearCopies,
} from "./trophy-text";
import { MISSION_DESCRIPTION_LINES } from "./test-fixtures/mission-descriptions";
import { SPOT_SUMMARY_LINES } from "./test-fixtures/spot-summaries";
import { TROPHY_DESCRIPTION_LINES } from "./test-fixtures/trophy-descriptions";

/** Confidence wording is background only, never rendered (ADR 0008). */
const DOUBT =
  /\b(unconfirmed|unverified|disputed|probably|possibly|reportedly|allegedly|likely|maybe|rumou?red?|confidence|best[- ]guess|sources? differ)\b/i;

// Fails on any invalid edit to data/curated.
describe("real curated data", () => {
  const data = loadCurated();

  it("has 5 chapters with 22/11/26/25/7 missions (91 total)", () => {
    expect(data.chapters.map((c) => c.missionCount)).toEqual([
      22, 11, 26, 25, 7,
    ]);
    expect(data.missions).toHaveLength(91);
  });

  it("has Tourist Trap (20), Checking Out (33), The Cartel Heist (59) and Sunset (83) as gates, each with checklist items", () => {
    const order = (mission: string) =>
      data.gates.find((g) => g.mission === mission)?.order;
    expect(order("tourist-trap")).toBe(20);
    expect(order("checking-out")).toBe(33);
    expect(order("the-cartel-heist")).toBe(59);
    expect(order("sunset")).toBe(83);
    expect(data.gates.map((g) => g.mission)).toEqual([
      "tourist-trap",
      "checking-out",
      "the-cartel-heist",
      "sunset",
    ]);
    for (const gate of data.gates) {
      expect(
        data.items.filter((i) => i.before_gate === gate.mission).length,
      ).toBeGreaterThan(0);
    }
  });

  // ADR 0021: edition-only entries are hidden from a standard-edition player.
  it.each([
    "dominator-buggy",
    "ultimate-edition-squalo",
    "ultimate-edition-vehicles",
    "ultimate-edition-retro-build",
  ])("tags the Ultimate Edition item %s", (id) => {
    expect(data.items.find((i) => i.id === id)?.requires).toBe("ultimate");
  });

  it.each(["rideout-customs", "one-eyed-willies-auto-shop", "stock-305"])(
    "tags the Ultimate Edition POI %s",
    (id) => {
      expect(data.pois.find((p) => p.id === id)?.requires).toBe("ultimate");
    },
  );

  it("has optional missions that share no slug with the main missions", () => {
    expect(data.optionalMissions.length).toBeGreaterThan(0);
    const mains = new Set(data.missions.map((m) => m.slug));
    expect(data.optionalMissions.filter((o) => mains.has(o.slug))).toEqual([]);
  });

  it("binds every optional mission that closes to a gate", () => {
    const unbound = data.optionalMissions.filter(
      (o) =>
        o.closesOrder !== null &&
        !data.gates.some((g) => g.order >= (o.closesOrder as number)),
    );
    expect(unbound.map((o) => o.slug)).toEqual([]);
  });

  // ADR 0022: the parallel groups and mission descriptions.
  describe("parallel groups and descriptions (ADR 0022)", () => {
    const described = data.missions.filter((m) => m.description !== null);

    it("groups Chapter 1's Keys odd jobs, the two after Coming Home and the two after Down to Earth", () => {
      const groups: Record<string, string[]> = {};
      for (const m of data.missions) {
        if (m.parallelGroup !== null) {
          (groups[m.parallelGroup] ??= []).push(m.slug);
        }
      }
      expect(groups).toEqual({
        "keys-odd-jobs": [
          "gear-up",
          "just-a-scratch",
          "lab-fees",
          "unwanted-attention",
          "pipework",
        ],
        "after-coming-home": ["buck-me", "clean-up-after-donnie"],
        "after-down-to-earth": ["clear-skies", "day-release"],
      });
    });

    it("describes every Chapter 1 main mission", () => {
      expect(
        described
          .filter((m) => m.chapter === "just-like-paradise")
          .map((m) => m.slug),
      ).toEqual(
        data.missions
          .filter((m) => m.chapter === "just-like-paradise")
          .map((m) => m.slug),
      );
    });

    it("names no mission, chapter, area, item, optional mission, POI, trophy or set a reader of the chapter's title list could not already see", () => {
      expect(descriptionLeaks(data)).toEqual([]);
    });

    it("gives Clean Up After Donnie its in-game objective as an alias (owner, 2026-12-04)", () => {
      expect(
        data.missions.find((m) => m.slug === "clean-up-after-donnie")?.aliases,
      ).toEqual(["Find Donnie's Package"]);
    });

    it("names, in a main mission's description or alias, nothing hidden at that mission (ADR 0020, amended 2026-12-04)", () => {
      expect(missionSearchTextLeaks(data)).toEqual([]);
    });

    it("has no description with confidence wording", () => {
      for (const m of described) {
        expect(m.description, m.slug).not.toMatch(DOUBT);
      }
    });

    it("has a description that is not a near copy of the research run's summary lines", () => {
      expect(Object.keys(MISSION_DESCRIPTION_LINES).sort()).toEqual(
        described.map((m) => m.slug).sort(),
      );
      expect(descriptionNearCopies(data, MISSION_DESCRIPTION_LINES)).toEqual(
        [],
      );
    });
  });

  it("derives the optional rows: Shirley's pair from Pipework, the Coming Home errands only while on it, Bad Driver! before Sunset", () => {
    const gate = (mission: string) => {
      const found = data.gates.find((g) => g.mission === mission);
      if (!found) throw new Error(`no gate ${mission}`);
      return found;
    };
    const rows = (mission: string, current: string) =>
      gateOptionals(data, gate(mission), current).map((r) => r.mission.slug);
    expect(rows("tourist-trap", "pipework")).toEqual(
      expect.arrayContaining(["get-shirleys-rum", "steal-the-scooter"]),
    );
    expect(rows("tourist-trap", "unwanted-attention")).not.toContain(
      "get-shirleys-rum",
    );
    const errands = [
      "get-lucias-clothes",
      "pick-up-groceries",
      "buy-flowers",
      "get-the-chop",
    ];
    expect(rows("tourist-trap", "coming-home")).toEqual(
      expect.arrayContaining([...errands, "buy-lucia-a-necklace"]),
    );
    for (const errand of errands) {
      expect(rows("tourist-trap", "buck-me")).not.toContain(errand);
    }
    expect(rows("tourist-trap", "buck-me")).toContain("buy-lucia-a-necklace");
    expect(rows("sunset", "party-hard")).toContain("bad-driver");
  });

  it("shows Clock Out from Day Release and Ring the Bell! from Swamped, not before", () => {
    const gate = data.gates.find((g) => g.mission === "tourist-trap");
    if (!gate) throw new Error("no gate tourist-trap");
    const rows = (current: string) =>
      gateOptionals(data, gate, current).map((r) => r.mission.slug);
    expect(rows("day-release")).toContain("clock-out");
    expect(rows("day-release")).not.toContain("ring-the-bell");
    expect(rows("swamped")).toContain("ring-the-bell");
    expect(rows("swamped")).not.toContain("clock-out");
  });

  it("lists optional strands that never close as safe to leave, from their opening mission", () => {
    const safe = (current: string) =>
      safeToLeave(data, current).map((o) => o.slug);
    expect(safe("unwanted-attention")).toEqual(
      expect.arrayContaining(["the-final-flush", "retest-freddies-defenses"]),
    );
    expect(safe("coffee-break")).toEqual(
      expect.arrayContaining([
        "circles-of-hell",
        "steal-vehicles-for-moses",
        "check-out-mckittrick-farm",
      ]),
    );
    expect(safe("coffee-break")).not.toContain("thrillbillies");
    expect(safe("coffee-break")).not.toContain("veteran-hunted");
    expect(safe("afternoon-delight")).toEqual(
      expect.arrayContaining(["thrillbillies", "veteran-hunted"]),
    );
  });

  it.each([
    ["whats-in-the-bag", "help-kirk-find-mr-mangrove", true],
    ["island-dreams", "help-kirk-find-mr-mangrove", false],
    ["daily-driver", "gellhorns-missing-tourists", true],
    ["moses", "gellhorns-missing-tourists", false],
    ["company-cars", "the-last-mile-passing-the-torch", true],
    ["another-life", "the-last-mile-passing-the-torch", false],
    ["sunset", "thats-where-the-money-is", true],
    ["vcia-takedown", "thats-where-the-money-is", true],
    ["vcia-takedown", "tail-the-security-van", true],
  ])(
    "at %s, the never-closing strand %s is safe to leave: %s",
    (current, slug, expected) => {
      const safe = safeToLeave(data, current).map((o) => o.slug);
      expect(safe.includes(slug)).toBe(expected);
    },
  );

  it.each([
    [
      "the-cartel-heist",
      "yasmanis-atm-jobs",
      "credit-check",
      "the-cartel-heist",
    ],
    ["sunset", "its-a-date", "photo-shoot", "making-gainz"],
    ["sunset", "this-is-a-free-call-from", "party-hard", "heavy-lifting"],
  ])(
    "gate %s lists %s while on %s and drops it on %s",
    (gateSlug, slug, opened, bound) => {
      const gate = data.gates.find((g) => g.mission === gateSlug);
      if (!gate) throw new Error(`no gate ${gateSlug}`);
      const rows = (current: string) =>
        gateOptionals(data, gate, current).map((r) => r.mission.slug);
      expect(rows(opened)).toContain(slug);
      expect(rows(bound)).not.toContain(slug);
    },
  );

  it("never closes an unmarked Strangers and Freaks strand (ADR 0008)", () => {
    expect(
      data.optionalMissions.filter(
        (o) => o.kind === "strangers-and-freaks" && o.closesAt !== "never",
      ),
    ).toEqual([]);
  });

  // ADR 0002 (amended 2026-11-26): item text may not name a mission after the
  // item's visible_after_mission, except its own gate's title. These are
  // off-list objective titles, not missions.yaml entries; "Pay Abe's Fee" is
  // used by both a Chapter 4 ($75,000) and a Chapter 5 ($150,000) BuckMe step.
  const offListLate = ["Honest Abe", "Pay Abe's Fee", "Unfinished Business"];
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  it("no item text or alias names a mission after its visible_after_mission, except its own gate", () => {
    expect(itemMissionTitleLeaks(data, offListLate)).toEqual([]);
  });

  it("no item text or alias names an optional mission before the item's visible_after_mission", () => {
    expect(itemOptionalNameLeaks(data)).toEqual([]);
  });

  it("no optional mission's title, note or alias names a main mission after its opens_after, except its gate", () => {
    expect(optionalMissionTitleLeaks(data, offListLate)).toEqual([]);
  });

  it("no optional mission's title, note or alias names an optional mission that opens later", () => {
    expect(optionalMissionOptionalNameLeaks(data)).toEqual([]);
  });

  it("no item or optional mission text or alias names a chapter before it starts, or a trophy before it is visible", () => {
    expect(itemChapterNameLeaks(data)).toEqual([]);
    expect(itemTrophyNameLeaks(data)).toEqual([]);
    expect(optionalChapterNameLeaks(data)).toEqual([]);
    expect(optionalTrophyNameLeaks(data)).toEqual([]);
  });

  const ofKind = (kind: string) => data.areas.filter((a) => a.kind === kind);

  it("has the five counties, with no parent and no aliases", () => {
    expect(ofKind("county").map((a) => [a.slug, a.name])).toEqual([
      ["kelly-county", "Kelly County"],
      ["vice-dale-county", "Vice-Dale County"],
      ["mariana-county", "Mariana County"],
      ["lummox-county", "Lummox County"],
      ["leonard-county", "Leonard County"],
    ]);
    for (const county of ofKind("county")) {
      expect(county).not.toHaveProperty("parent");
      expect(county).not.toHaveProperty("aliases");
    }
  });

  it("has the six regions in map order, each under its county", () => {
    expect(ofKind("region").map((a) => [a.slug, a.parent])).toEqual([
      ["vice-city", "vice-dale-county"],
      ["leonida-keys", "mariana-county"],
      ["grassrivers", "mariana-county"],
      ["port-gellhorn", "kelly-county"],
      ["ambrosia", "kelly-county"],
      ["mount-kalaga", "lummox-county"],
    ]);
  });

  it("has the sixteen districts, each under its listed parent", () => {
    expect(ofKind("district").map((a) => [a.slug, a.parent])).toEqual([
      ["bayside", "vice-city"],
      ["la-perle", "vice-city"],
      ["salton", "vice-city"],
      ["stockyard", "vice-city"],
      ["rockridge", "vice-city"],
      ["little-cuba", "vice-city"],
      ["downtown-vice-city", "vice-city"],
      ["vice-beach", "vice-city"],
      ["capri", "mariana-county"],
      ["millport", "lummox-county"],
      ["hamlet", "vice-dale-county"],
      ["key-lento", "leonida-keys"],
      ["watson-bay", "grassrivers"],
      ["grayson", "lummox-county"],
      ["belville", "leonard-county"],
      ["emerald-springs", "kelly-county"],
    ]);
  });

  it("has every area on the open map from the first mission", () => {
    expect(data.areas).toHaveLength(27);
    expect(data.areas.map((a) => a.visible_after_mission)).toEqual(
      data.areas.map(() => data.missions[0].slug),
    );
  });

  // ADR 0010 (updated 2026-11-27): no curated text the app can render names an
  // area before the area is visible at the point the text can show.
  it("no item, optional, mission title, chapter name or gate lost entry names an area before it is visible", () => {
    expect(areaTextLeaks(data)).toEqual([]);
  });

  // Item titles are spoilers too (the checklist names them only once visible),
  // so no renderable text names one before the item is visible.
  it("no optional, item, mission title, chapter name or gate lost entry names an item before it is visible", () => {
    expect(itemTitleLeaks(data)).toEqual([]);
  });

  // ADR 0008 (note 2026-12-03): rendered text states facts plainly and never
  // names a guide site or player; names live in sources, evidence and comments.
  it("no rendered curated text names a source or attributes a fact to guides or players", () => {
    expect(sourceNameLeaks(data)).toEqual([]);
  });

  // The rule matches whole-word titles, so a short or repeated one would
  // match unrelated text or hide which item a leak names.
  it("item titles are unique and specific enough for the text rule", () => {
    const seen = new Set<string>();
    for (const item of data.items) {
      const title = normalizeAreaName(item.title);
      expect(seen.has(title), `${item.id} repeats "${item.title}"`).toBe(false);
      seen.add(title);
      expect(
        title.split(" ").length >= 3 || title.length >= 8,
        `${item.id} title "${item.title}" is too generic`,
      ).toBe(true);
    }
  });

  it("no gate lost entry names a mission (the app shows it as a countdown)", () => {
    const titles = [
      ...data.missions.flatMap(missionNames),
      ...data.optionalMissions.flatMap(titleNames),
    ];
    const leaks: string[] = [];
    for (const gate of data.gates) {
      for (const entry of gate.lost) {
        for (const title of [...titles, ...offListLate]) {
          if (norm(entry).includes(norm(title))) {
            leaks.push(`${gate.mission}: "${entry}" names ${title}`);
          }
        }
      }
    }
    expect(leaks).toEqual([]);
  });
  describe("training.yaml (ADR 0012)", () => {
    const { rules, challenges } = data.training;
    const texts = trainingTexts(data.training);
    const raw = parse(
      readFileSync(path.join(CURATED_DIR, "training.yaml"), "utf8"),
    ) as Record<string, unknown>;

    it("holds rules and challenges only: the places moved to pois.yaml", () => {
      expect(Object.keys(raw).sort()).toEqual(["challenges", "rules"]);
    });

    it("has one rule per stat, and the Focus rule says it never slips", () => {
      expect(rules.map((r) => r.stat)).toEqual(["Strength", "Cardio", "Focus"]);
      const focus = rules.find((r) => r.stat === "Focus");
      expect(focus?.line).toMatch(/never slips/i);
    });

    it("has exactly the game's ten Fitness challenges", () => {
      expect(challenges.map((c) => c.title).sort()).toEqual(
        [
          "Balanced Workout",
          "Cardio Regime",
          "Foot Travel",
          "Gym Member",
          "Pro Cyclist",
          "Pro Swimmer",
          "Southwind Cycle",
          "Strength Regime",
          "Tequesta Swim",
          "Waning Sands Run",
        ].sort(),
      );
    });

    it("cites at least one source on every challenge", () => {
      for (const entry of challenges) {
        expect(entry.sources.length, entry.id).toBeGreaterThan(0);
      }
    });

    it("no challenge id is an item id or a mission slug (item_checks key space)", () => {
      const taken = new Set([
        ...data.items.map((i) => i.id),
        ...data.missions.map((m) => m.slug),
        ...data.optionalMissions.map((o) => o.slug),
      ]);
      expect(challenges.filter((c) => taken.has(c.id))).toEqual([]);
    });

    // ADR 0002 and ADR 0010: the text rules run over the file's renderable text.
    it("no training text names an area, an item title or a mission before it is visible", () => {
      expect(
        areaTextLeaks(data).filter((l) => l.startsWith("training")),
      ).toEqual([]);
      expect(
        itemTitleLeaks(data).filter((l) => l.startsWith("training")),
      ).toEqual([]);
      expect(trainingMissionTitleLeaks(data)).toEqual([]);
    });

    // ADR 0008: no confidence labels; the doubt lives in evidence. A per-run
    // Focus amount is a soft value the research could not pin down.
    it("has no confidence wording and no percentage in any text", () => {
      const doubt =
        /\b(unconfirmed|unverified|disputed|probably|possibly|reportedly|allegedly|likely|maybe|rumou?red?|confidence|best[- ]guess|sources? differ)\b/i;
      for (const t of texts) {
        expect(t.text, t.where).not.toMatch(doubt);
        expect(t.text, t.where).not.toMatch(/%/);
      }
    });

    it("keeps evidence out of the parsed data", () => {
      expect(JSON.stringify(data.training)).not.toContain('"evidence"');
    });
  });

  describe("pois.yaml (ADR 0018)", () => {
    const { pois } = data;
    const order = new Map(data.missions.map((m) => [m.slug, m.order]));
    const raw = parse(
      readFileSync(path.join(CURATED_DIR, "pois.yaml"), "utf8"),
    ) as { pois: { id: string; evidence?: { note?: string } }[] };

    // The twelve places moved verbatim from training.yaml, in file order.
    const moved: [id: string, fee: string, after: string, area: string][] = [
      ["muscle-sands", "Free", "welcome-to-vice-city", "vice-beach"],
      ["grand-majestic-gym", "$250", "welcome-to-vice-city", "vice-city"],
      ["vice-seven-gym", "$450", "welcome-to-vice-city", "vice-city"],
      ["dynamix-fitness", "$600", "welcome-to-vice-city", "bayside"],
      ["venus-fitness", "$600", "welcome-to-vice-city", "vice-beach"],
      ["zenith-gym", "$900", "welcome-to-vice-city", "downtown-vice-city"],
      ["aichi-outdoor-gym", "$950", "welcome-to-vice-city", "vice-beach"],
      ["y-hotel-fitness-club", "$1,200", "welcome-to-vice-city", "vice-beach"],
      ["ajax-gym", "$1,800", "making-gainz", "vice-city"],
      ["rodgers-ranch-focus-loop", "$5 waiver", "girls-trip", "kelly-county"],
      ["starlet-motel-pool", "Free", "ambulance-chaser", "port-gellhorn"],
      ["jason-back-deck", "Free", "prologue", "key-lento"],
    ];

    const training = pois.filter((p) => p.kind === "training");

    it("holds the twelve training places first, in file order", () => {
      expect(pois.slice(0, 12)).toEqual(training);
      expect(
        training.map((p) => [p.id, p.fee, p.visible_after_mission, p.area]),
      ).toEqual(moved);
    });

    it("keeps each place's stats, and lists none twice", () => {
      const stats = (id: string) => pois.find((p) => p.id === id)?.stats;
      expect(stats("dynamix-fitness")).toEqual(["Strength", "Cardio"]);
      expect(stats("rodgers-ranch-focus-loop")).toEqual(["Focus"]);
      for (const p of training) {
        expect(new Set(p.stats).size, p.id).toBe(p.stats?.length);
      }
    });

    it("shows the higher fee where sources split: Zenith at $900, not $750", () => {
      expect(pois.find((p) => p.id === "zenith-gym")?.fee).toBe("$900");
    });

    it("gates the gyms after Welcome to Vice City, and Ajax after Making Gainz", () => {
      const after = (id: string) =>
        order.get(pois.find((p) => p.id === id)?.visible_after_mission ?? "");
      const first = order.get("welcome-to-vice-city");
      for (const [id, , gate] of moved.slice(0, 8)) {
        expect(after(id), id).toBe(order.get(gate));
        expect(after(id), id).toBe(first);
      }
      expect(after("ajax-gym")).toBe(order.get("making-gainz"));
    });

    it("cites at least one source on every POI", () => {
      for (const p of pois) {
        expect(p.sources.length, p.id).toBeGreaterThan(0);
      }
    });

    // Every kind had sources at the bar (plan step 2b), so none ships empty.
    it("ships no kind empty", () => {
      const empty = POI_KINDS.filter((k) => !pois.some((p) => p.kind === k));
      expect(empty).toEqual([]);
    });

    // ADR 0018: one tier A source or two tier B (docs/sources.md). Tier C and
    // X sites never count, so they are not listed. YouTube is left out: only
    // first-hand footage is tier A, and a host can't tell that apart from a
    // walkthrough channel, so a video never carries a POI here on its own.
    // Training places came over from training.yaml under its own rules and are
    // checked there.
    it("meets the source bar on every researched POI: one tier A or two tier B", () => {
      const tierA = [
        "vifieldguide.com",
        "powerpyx.com",
        "ign.com",
        "keengamer.com",
        "game8.jp",
        "game8.co",
        "gamewith.jp",
      ];
      const tierB = [
        "gta.wiki",
        "beebom.com",
        "polygon.com",
        "videogameschronicle.com",
        "outputlag.com",
        "comicbook.com",
        "gamespot.com",
        "gamesradar.com",
        "vice.com",
      ];
      const below = pois
        .filter((p) => p.kind !== "training")
        .filter((p) => {
          const hosts = new Set(
            p.sources.map((s) => new URL(s.url).hostname.replace(/^www\./, "")),
          );
          const b = [...hosts].filter((h) => tierB.includes(h)).length;
          return !tierA.some((h) => hosts.has(h)) && b < 2;
        })
        .map((p) => p.id);
      expect(below).toEqual([]);
    });

    it("has no POI id that is an item id, a mission slug, a challenge, a trophy or a set (one id space)", () => {
      const taken = new Set([
        ...data.items.map((i) => i.id),
        ...data.missions.map((m) => m.slug),
        ...data.optionalMissions.map((o) => o.slug),
        ...data.training.challenges.map((c) => c.id),
        ...data.trophies.map((t) => t.id),
        ...data.collectibles.map((s) => s.id),
      ]);
      expect(pois.filter((p) => taken.has(p.id))).toEqual([]);
    });

    // ADR 0002, 0010, 0014: the text rules run over the file's renderable text.
    it("no POI text names an area, an item title, a mission, a chapter or a trophy before it is visible", () => {
      expect(areaTextLeaks(data).filter((l) => l.startsWith("poi "))).toEqual(
        [],
      );
      expect(itemTitleLeaks(data).filter((l) => l.startsWith("poi "))).toEqual(
        [],
      );
      expect(poiMissionTitleLeaks(data)).toEqual([]);
      expect(poiChapterNameLeaks(data)).toEqual([]);
      expect(poiTrophyNameLeaks(data)).toEqual([]);
    });

    it("no item text, optional mission text or POI alias names a POI that is hidden at its gate", () => {
      expect(itemPoiNameLeaks(data)).toEqual([]);
      expect(optionalPoiNameLeaks(data)).toEqual([]);
      expect(poiAliasPoiNameLeaks(data)).toEqual([]);
    });

    // ADR 0008: no confidence labels; the doubt lives in evidence.
    it("has no confidence wording and no percentage in any text", () => {
      const doubt =
        /\b(unconfirmed|unverified|disputed|probably|possibly|reportedly|allegedly|likely|maybe|rumou?red?|confidence|best[- ]guess|sources? differ)\b/i;
      for (const t of poiTexts(pois)) {
        expect(t.text, t.where).not.toMatch(doubt);
        expect(t.text, t.where).not.toMatch(/%/);
      }
    });

    it("keeps evidence out of the parsed data", () => {
      expect(JSON.stringify(pois)).not.toContain('"evidence"');
    });

    it("carries an evidence note on every POI in the file", () => {
      expect(raw.pois.map((p) => p.id)).toEqual(pois.map((p) => p.id));
      for (const p of raw.pois) {
        expect(p.evidence?.note?.trim().length ?? 0, p.id).toBeGreaterThan(0);
      }
    });
  });

  describe("trophies.yaml (ADR 0014)", () => {
    const { trophies } = data;
    const byId = new Map(trophies.map((t) => [t.id, t]));
    const gateOf = (id: string) => byId.get(id)?.visible_after_mission;

    it("has the game's 55 trophies: 1 Platinum, 2 Gold, 6 Silver, 46 Bronze", () => {
      expect(trophyCountIssues(trophies)).toEqual([]);
      expect(
        trophies.filter((t) => t.grade !== "Bronze" && t.grade !== "Silver"),
      ).toHaveLength(3);
      expect(trophies.find((t) => t.grade === "Platinum")?.name).toBe(
        "Vice Got a Price!",
      );
    });

    it("lists the kinds in section order: story, side, activity, collect", () => {
      const rank = ["story", "side", "activity", "collect"];
      const ranks = trophies.map((t) => rank.indexOf(t.kind));
      expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
      expect(new Set(ranks).size).toBe(4);
      expect(trophies.filter((t) => t.kind === "story")).toHaveLength(12);
    });

    it("gates each chapter trophy at the first main mission of the chapter it names (Just Like Paradise at Gone Fishing)", () => {
      const chapterTrophies = data.chapters.map((c) => ({
        chapter: c.slug,
        first: data.missions.find((m) => m.chapter === c.slug)?.slug,
        trophy: trophies.find(
          (t) => normalizeAreaName(t.name) === normalizeAreaName(c.title),
        ),
      }));
      expect(chapterTrophies.every((c) => c.trophy !== undefined)).toBe(true);
      expect(
        chapterTrophies.map((c) => [
          c.trophy?.id,
          c.trophy?.visible_after_mission,
        ]),
      ).toEqual([
        ["just-like-paradise", "gone-fishing"],
        ["paradise-lost", "whats-in-the-bag"],
        ["tits-ass-drug-money", "welcome-to-vice-city"],
        ["vice-city-baby", "ocean-beach"],
        ["top-of-the-world-ma", "bird-in-the-hand"],
      ]);
      // Chapter 1's own trophy is awarded after its first mission; the rest
      // show at their chapter's first.
      for (const c of chapterTrophies.slice(1)) {
        expect(c.trophy?.visible_after_mission, c.chapter).toBe(c.first);
      }
    });

    it("gates a strand trophy at the main mission that opens its awarding optional mission, never the optional", () => {
      const finale: Record<string, string> = {
        "road-to-rehabilitation": "puff-puff-pass",
        "this-was-no-boat-accident": "maritime-dispute",
        "the-lone-rider": "hometown-heroes",
        "supply-and-demand": "delivery-day",
        "spin-on-this-trophy": "spin-on-this",
        "fair-game": "veteran-hunted",
        "lets-go-bowling": "kingpin-bowling-job",
      };
      for (const [id, optional] of Object.entries(finale)) {
        const mission = data.optionalMissions.find((o) => o.slug === optional);
        expect(gateOf(id), id).toBe(mission?.opensAnchor);
        expect(byId.get(id)?.links, id).toContain(optional);
      }
      expect(gateOf("road-to-rehabilitation")).toBe("car-service");
      expect(gateOf("this-was-no-boat-accident")).toBe("dubious-provenance");
      expect(gateOf("spin-on-this-trophy")).toBe("here-kitty-kitty");
    });

    it("gates the other story trophies at the mission that awards them, and Capital Offense after the key cloner", () => {
      expect(gateOf("you-gotta-know-when-to-get-off")).toBe(
        "the-end-of-the-road",
      );
      expect(gateOf("trust")).toBe("breakfast-run");
      expect(gateOf("snow-storm")).toBe("operation-savage-glory");
      expect(gateOf("capital-offense")).toBe("steal-the-zorrusso-for-randy");
    });

    it("links the checklist entries that count toward a trophy", () => {
      expect(byId.get("dont-touch-my-deck")?.links).toEqual([
        "collect-cards",
        "motel-cards",
      ]);
      expect(byId.get("lets-go-bowling")?.links).toEqual([
        "kingpin-bowling-job",
      ]);
      expect(byId.get("personal-best")?.links).toEqual(["partner-workouts"]);
      expect(byId.get("vice-got-a-price")?.links).toEqual([]);
    });

    it("cites at least one source on every trophy", () => {
      for (const t of trophies) {
        expect(t.sources.length, t.id).toBeGreaterThan(0);
      }
    });

    it("no trophy id is an item id, a mission slug or a challenge id (item_checks key space)", () => {
      const taken = new Set([
        ...data.items.map((i) => i.id),
        ...data.missions.map((m) => m.slug),
        ...data.optionalMissions.map((o) => o.slug),
        ...data.training.challenges.map((c) => c.id),
      ]);
      expect(trophies.filter((t) => taken.has(t.id))).toEqual([]);
    });

    // ADR 0002 and ADR 0014: the text rules run over name and requirement.
    it("no trophy text names an area, an item title, a mission or a chapter before it is visible", () => {
      const own = (leaks: string[]) =>
        leaks.filter((l) => l.startsWith("trophy"));
      expect(own(areaTextLeaks(data))).toEqual([]);
      expect(own(itemTitleLeaks(data))).toEqual([]);
      expect(trophyMissionTitleLeaks(data)).toEqual([]);
      expect(trophyChapterNameLeaks(data)).toEqual([]);
    });

    it("writes each requirement in about 14 words or fewer, with no confidence wording (ADR 0008)", () => {
      for (const t of trophyTexts(trophies)) {
        expect(t.text, t.where).not.toMatch(DOUBT);
      }
      for (const t of trophies) {
        expect(t.requirement.split(/\s+/).length, t.id).toBeLessThanOrEqual(14);
      }
    });

    it("has a requirement that is not a near copy of the research run's description lines", () => {
      expect(Object.keys(TROPHY_DESCRIPTION_LINES).sort()).toEqual(
        trophies.map((t) => t.id).sort(),
      );
      expect(trophyNearCopies(trophies, TROPHY_DESCRIPTION_LINES)).toEqual([]);
    });

    it("keeps evidence out of the parsed data", () => {
      expect(JSON.stringify(trophies)).not.toContain('"evidence"');
    });
  });

  describe("collectibles.yaml (ADR 0016)", () => {
    const sets = data.collectibles;
    const byId = new Map(sets.map((s) => [s.id, s]));
    const order = new Map(data.missions.map((m) => [m.slug, m.order]));
    const raw = parse(
      readFileSync(path.join(CURATED_DIR, "collectibles.yaml"), "utf8"),
    ) as {
      sets: {
        id: string;
        evidence?: { note?: string };
        spots?: { id: string; evidence?: { note?: string } }[];
      }[];
    };

    it("lists the fourteen counted sets, grouped in the screen's order", () => {
      expect(sets.map((s) => [s.group, s.id])).toEqual([
        ["collections", "card-sets"],
        ["collections", "waink-locations"],
        ["collections", "ahol-street-art"],
        ["exploration", "cocaine-flamingos"],
        ["exploration", "meditation-spots"],
        ["exploration", "underwater-discoveries"],
        ["exploration", "kenton-sets"],
        ["exploration", "reading-material"],
        ["exploration", "discovered-styles"],
        ["activities", "basketball-hoops"],
        ["activities", "stunts"],
        ["discovery", "vehicles"],
        ["discovery", "weapons"],
        ["discovery", "animals"],
      ]);
      const ranks = sets.map((s) => COLLECTIBLE_GROUPS.indexOf(s.group));
      expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    });

    // The ADR 0008 tie-break: a total takes the higher figure where sources
    // split, and the 100% figure is the game's own.
    it.each([
      ["card-sets", 18, 15],
      ["waink-locations", 108, 100],
      ["ahol-street-art", 112, undefined],
      ["cocaine-flamingos", 125, 100],
      ["meditation-spots", 18, 15],
      ["underwater-discoveries", 33, undefined],
      ["kenton-sets", 7, 5],
      ["reading-material", 34, 30],
      ["discovered-styles", 79, 70],
      ["basketball-hoops", 100, 90],
      ["stunts", 397, 300],
      ["vehicles", 277, 200],
      ["weapons", 66, 50],
      ["animals", 255, 100],
    ])("%s has total %i and 100%% at %s", (id, total, target) => {
      expect(byId.get(id)?.total).toBe(total);
      expect(byId.get(id)?.completion_target).toBe(target);
    });

    it("names a trophy and its count only where the game ties one to the set", () => {
      expect(
        sets
          .filter((s) => s.trophy !== undefined)
          .map((s) => [s.id, s.trophy, s.trophy_target]),
      ).toEqual([
        ["card-sets", "dont-touch-my-deck", 3],
        ["waink-locations", "you-wainker", 100],
        ["meditation-spots", "positive-mental-attitude", 18],
        ["stunts", "cunning-stunts", 250],
        ["vehicles", "whip-it-good", 100],
      ]);
    });

    it("takes the latest plausible mission where sources split (ADR 0008)", () => {
      const gate = (id: string) => byId.get(id)?.visible_after_mission;
      for (const id of [
        "card-sets",
        "waink-locations",
        "cocaine-flamingos",
        "reading-material",
        "discovered-styles",
        "basketball-hoops",
        "stunts",
      ]) {
        expect(gate(id), id).toBe("gone-fishing");
      }
      expect(gate("ahol-street-art")).toBe("welcome-to-vice-city");
      expect(gate("meditation-spots")).toBe("down-to-earth");
      expect(gate("underwater-discoveries")).toBe("island-dreams");
      expect(gate("kenton-sets")).toBe("feng-shui");
      for (const id of ["vehicles", "weapons", "animals"]) {
        expect(gate(id), id).toBe("moses");
      }
    });

    it("opens the last two Kenton sets with Maritime Disputes, the job they follow", () => {
      const job = data.optionalMissions.find(
        (o) => o.slug === "maritime-dispute",
      );
      const spots = (byId.get("kenton-sets")?.spots ?? []).filter(
        (s) =>
          s.section === "Belpoint Strait" || s.section === "Bobcat Dive Site",
      );
      expect(spots).toHaveLength(11);
      for (const s of spots) {
        expect(s.visible_after_mission, s.id).toBe(job?.opensAnchor);
      }
    });

    it("gates no set before the first free-roam mission, Gone Fishing", () => {
      const first = order.get("gone-fishing") as number;
      for (const s of sets) {
        expect(order.get(s.visible_after_mission), s.id).toBeGreaterThanOrEqual(
          first,
        );
      }
    });

    it("cites at least one https source with an access date on every set", () => {
      for (const s of sets) {
        expect(s.sources.length, s.id).toBeGreaterThan(0);
        for (const source of s.sources) {
          expect(source.url, s.id).toMatch(/^https:\/\//);
          expect(source.accessed, s.id).toBe("2026-11-29");
        }
      }
    });

    it("no set id is an item id, a mission slug, a challenge id or a trophy id (shared id space)", () => {
      const taken = new Set([
        ...data.items.map((i) => i.id),
        ...data.missions.map((m) => m.slug),
        ...data.optionalMissions.map((o) => o.slug),
        ...data.training.challenges.map((c) => c.id),
        ...data.trophies.map((t) => t.id),
      ]);
      expect(sets.filter((s) => taken.has(s.id))).toEqual([]);
    });

    // ADR 0002 and ADR 0016: the text rules run over each set's name.
    it("no set name names an area, an item title, a mission, a chapter or a hidden trophy before it is visible", () => {
      const own = (leaks: string[]) =>
        leaks.filter((l) => l.startsWith("set "));
      expect(own(areaTextLeaks(data))).toEqual([]);
      expect(own(itemTitleLeaks(data))).toEqual([]);
      expect(collectibleMissionTitleLeaks(data)).toEqual([]);
      expect(collectibleChapterNameLeaks(data)).toEqual([]);
      expect(collectibleTrophyNameLeaks(data)).toEqual([]);
    });

    it("has no confidence wording in any name (ADR 0008)", () => {
      const doubt =
        /\b(unconfirmed|unverified|disputed|probably|possibly|reportedly|allegedly|likely|maybe|rumou?red?|confidence|best[- ]guess|sources? differ)\b/i;
      for (const t of collectibleTexts(sets)) {
        expect(t.text, t.where).not.toMatch(doubt);
      }
    });

    it("keeps evidence out of the parsed data", () => {
      expect(JSON.stringify(sets)).not.toContain('"evidence"');
    });

    it("carries an evidence note on every set in the file", () => {
      expect(raw.sets.map((s) => s.id)).toEqual(sets.map((s) => s.id));
      for (const s of raw.sets) {
        expect(s.evidence?.note?.trim().length ?? 0, s.id).toBeGreaterThan(0);
      }
    });

    // ADR 0023: collectible spots, checked on every spot in the real data.
    describe("spots (ADR 0023)", () => {
      const spots = sets.flatMap((s) => s.spots ?? []);
      const rawSpots = raw.sets.flatMap((s) => s.spots ?? []);

      it("cites at least one https source on every spot", () => {
        for (const spot of spots) {
          expect(spot.sources.length, spot.id).toBeGreaterThan(0);
          for (const source of spot.sources) {
            expect(source.url, spot.id).toMatch(/^https:\/\//);
          }
        }
      });

      it("keeps evidence out of the parsed data", () => {
        expect(JSON.stringify(spots)).not.toContain('"evidence"');
      });

      it("carries an evidence note on every spot in the file", () => {
        expect(rawSpots.map((p) => p.id)).toEqual(spots.map((p) => p.id));
        for (const spot of rawSpots) {
          expect(
            spot.evidence?.note?.trim().length ?? 0,
            spot.id,
          ).toBeGreaterThan(0);
        }
      });

      // ADR 0002, 0008, 0010, 0014, 0018, 0023: the text rules run over each
      // spot's location, read at the spot's own gate.
      it("no location names an area, an item title, a mission, a chapter, a hidden trophy or a hidden POI before it is visible", () => {
        const own = (leaks: string[]) =>
          leaks.filter((l) => l.startsWith("spot "));
        expect(own(areaTextLeaks(data))).toEqual([]);
        expect(own(itemTitleLeaks(data))).toEqual([]);
        expect(spotMissionTitleLeaks(data)).toEqual([]);
        expect(spotChapterNameLeaks(data)).toEqual([]);
        expect(spotTrophyNameLeaks(data)).toEqual([]);
        expect(spotPoiNameLeaks(data)).toEqual([]);
      });

      it("no location names a source or attributes a fact to guides or players", () => {
        expect(
          sourceNameLeaks(data).filter((l) => l.startsWith("spot ")),
        ).toEqual([]);
      });

      it("has no confidence wording in any location", () => {
        for (const t of spotTexts(sets)) {
          expect(t.text, t.where).not.toMatch(DOUBT);
        }
      });

      it("has a location that is not a near copy of the research run's summary lines", () => {
        const ids = new Set(spots.map((p) => p.id));
        expect(
          Object.keys(SPOT_SUMMARY_LINES).filter((id) => !ids.has(id)),
        ).toEqual([]);
        expect(spotNearCopies(data, SPOT_SUMMARY_LINES)).toEqual([]);
      });
    });

    // The card sets count in sections (ADR 0023), and a sections-counted set is
    // complete once it has `total` sections. A set listed part-way must not look
    // done, so each card set lands whole: a section holds exactly its set's cards.
    it("lists every card set that appears with all of its cards, and no other section", () => {
      const cardsInSet: Record<string, number> = {
        "Vice City Flamingos": 24,
        "Vice City Narcos": 24,
        "Vice City Manatees": 24,
        "Vice City Club De Futbol": 30,
        "Liberty City Swingers": 24,
        "Liberty City Penetrators": 24,
        "Liberty City Wrath": 24,
        "Los Santos Corkers": 24,
        "Los Santos Panic": 24,
        "Los Santos Pounders": 24,
        "Backyard Wrestling": 12,
        "America's Next Top Hooker": 24,
        "Delights Dancers": 18,
        "Jack of Hearts Dancers": 36,
        "Nine1Nine Dancers": 36,
        "The Legends of Ratface": 36,
        "Right Wing: America's Hero": 36,
        "Ed Comics Universe": 36,
      };
      const listed = new Map<string, number>();
      const cardSets = byId.get("card-sets");
      expect(cardSets).toBeDefined();
      for (const spot of cardSets?.spots ?? []) {
        const section = spot.section ?? "";
        listed.set(section, (listed.get(section) ?? 0) + 1);
      }
      expect(Object.fromEntries(listed)).toEqual(
        Object.fromEntries(
          Object.entries(cardsInSet).filter(([section]) => listed.has(section)),
        ),
      );
    });

    it("says 'VI Field Guide only' in the evidence of each set that rests on it alone", () => {
      const only = raw.sets
        .filter((s) => s.evidence?.note?.includes("VI Field Guide only"))
        .map((s) => s.id);
      expect(only).toEqual([
        "ahol-street-art",
        "discovered-styles",
        "basketball-hoops",
      ]);
    });
  });

  // ADR 0010, 0023: the map shows no LockedRow and no locked count, so no text
  // an area sheet prints may say "unlock" or "locked".
  it("has no text on the map or an area sheet that says unlock or locked", () => {
    expect(areaSheetLockWords(data)).toEqual([]);
  });

  describe("romance.yaml and criminal-profile.yaml (ADR 0019)", () => {
    const { romance, criminalProfile } = data;
    type RawEntry = { id: string; evidence?: { note?: string } };
    const rawRomance = parse(
      readFileSync(path.join(CURATED_DIR, "romance.yaml"), "utf8"),
    ) as {
      levels: RawEntry[];
      raises: RawEntry[];
      lowers: RawEntry[];
      stakes: RawEntry;
    };
    const rawProfile = parse(
      readFileSync(path.join(CURATED_DIR, "criminal-profile.yaml"), "utf8"),
    ) as { tiers: RawEntry[] };
    const rawEntries = [
      ...rawRomance.levels,
      ...rawRomance.raises,
      ...rawRomance.lowers,
      rawRomance.stakes,
      ...rawProfile.tiers,
    ];
    const entries = [
      ...romance.levels,
      ...romance.raises,
      ...romance.lowers,
      romance.stakes,
      ...criminalProfile.tiers,
    ];
    const texts = [...romanceTexts(romance), ...profileTexts(criminalProfile)];

    it("holds the four levels with their names", () => {
      expect(romance.levels.map((l) => [l.level, l.name])).toEqual([
        [1, "Running on Empty"],
        [2, "Partners in Crime"],
        [3, "Crazy in Love"],
        [4, "Hot Together"],
      ]);
    });

    it("keeps the minority level-2 name in the entry's evidence and out of every rendered string", () => {
      const names = ["Not So Hot"];
      for (const t of texts) {
        for (const name of names) {
          expect(namesTitle(t.text, name), `${t.where}: ${name}`).toBe(false);
        }
      }
      const note = rawRomance.levels[1].evidence?.note ?? "";
      for (const name of names) expect(namesTitle(note, name), name).toBe(true);
    });

    it("prefixes every id with its file's name", () => {
      for (const e of [
        ...romance.levels,
        ...romance.raises,
        ...romance.lowers,
        romance.stakes,
      ]) {
        expect(e.id.startsWith("romance-"), e.id).toBe(true);
      }
      for (const t of criminalProfile.tiers) {
        expect(t.id.startsWith("profile-"), t.id).toBe(true);
      }
    });

    it("gates every entry at Coming Home, except the stakes block, which matches relationship-before-sunset: from Ocean Beach, before Sunset, lost at Sunset", () => {
      const twin = data.items.find(
        (i) => i.id === "relationship-before-sunset",
      );
      expect(twin?.visible_after_mission).toBe("ocean-beach");
      expect(twin?.before_gate).toBe("sunset");
      expect(romance.stakes.visible_after_mission).toBe(
        twin?.visible_after_mission,
      );
      expect(romance.stakes.before_gate).toBe(twin?.before_gate);
      expect(romance.stakes.lost_at_mission).toBe("sunset");
      expect(romance.stakes.lost_at_mission).toBe(twin?.lost_at_mission);
      const early = entries.filter((e) => e !== romance.stakes);
      expect(early.length).toBeGreaterThan(0);
      for (const e of early) {
        expect(e.visible_after_mission, e.id).toBe("coming-home");
      }
    });

    it("names Sunset, its own gate, as the talk's mission and no other mission", () => {
      const first = romance.stakes.lines[0];
      expect(first).toMatch(
        /^Right after Sunset, Jason and Lucia talk about staying together,/,
      );
      const all = romance.stakes.lines.join(" ");
      const named = data.missions
        .filter((m) => namesTitle(all, m.title))
        .map((m) => m.slug);
      expect(named).toEqual(["sunset"]);
    });

    it("states the breakup risk as relationship-before-sunset does, and names no mission or ending", () => {
      const lines = romance.stakes.lines;
      const all = lines.join(" ");
      expect(all).toMatch(/level 3/i);
      expect(all).toMatch(/permanent/i);
      expect(all).toMatch(/criminal partners/i);
      // The one ending line says "can", names no source and no ending.
      const ending = lines.filter((l) => /ending/i.test(l));
      expect(ending).toHaveLength(1);
      expect(ending[0]).toMatch(/^Neglect can also lock you out of /);
      expect(ending[0]).toMatch(/\bone ending\b/);
    });

    it("names no ending anywhere else in either file", () => {
      for (const t of texts) {
        if (t.where === `romance ${romance.stakes.id}`) continue;
        expect(t.text, t.where).not.toMatch(/ending/i);
      }
    });

    it("has no confidence wording and no percentage in any text (ADR 0008)", () => {
      const doubt =
        /\b(unconfirmed|unverified|disputed|probably|possibly|reportedly|allegedly|likely|maybe|rumou?red?|confidence|best[- ]guess|sources? differ)\b/i;
      for (const t of texts) {
        expect(t.text, t.where).not.toMatch(doubt);
        expect(t.text, t.where).not.toMatch(/%/);
      }
    });

    // ADR 0019: one tier A source or two tier B (docs/sources.md); gtabase is
    // a PowerPyx chain member, so it counts as a B source but never as a
    // second source beside PowerPyx.
    it("meets the source bar on every entry: one tier A or two tier B", () => {
      const tierA = [
        "powerpyx.com",
        "ign.com",
        "keengamer.com",
        "vifieldguide.com",
      ];
      const tierB = [
        "videogameschronicle.com",
        "gtabase.com",
        "gta.wiki",
        "polygon.com",
        "gamesradar.com",
      ];
      const below = entries
        .filter((e) => {
          const hosts = new Set(
            e.sources.map((s) => new URL(s.url).hostname.replace(/^www\./, "")),
          );
          const b = [...hosts].filter((h) => tierB.includes(h)).length;
          return !tierA.some((h) => hosts.has(h)) && b < 2;
        })
        .map((e) => e.id);
      expect(below).toEqual([]);
    });

    // ADR 0002, 0010, 0014: the text rules run over the files' renderable text.
    it("no text names an area, an item title, a mission, a chapter or a hidden trophy before it is visible", () => {
      const own = (leaks: string[]) =>
        leaks.filter(
          (l) => l.startsWith("romance ") || l.startsWith("profile "),
        );
      expect(own(areaTextLeaks(data))).toEqual([]);
      expect(own(itemTitleLeaks(data))).toEqual([]);
      expect(romanceMissionTitleLeaks(data)).toEqual([]);
      expect(romanceChapterNameLeaks(data)).toEqual([]);
      expect(romanceTrophyNameLeaks(data)).toEqual([]);
      expect(profileMissionTitleLeaks(data)).toEqual([]);
      expect(profileChapterNameLeaks(data)).toEqual([]);
      expect(profileTrophyNameLeaks(data)).toEqual([]);
    });

    it("keeps evidence out of the parsed data", () => {
      expect(JSON.stringify(romance)).not.toContain('"evidence"');
      expect(JSON.stringify(criminalProfile)).not.toContain('"evidence"');
    });

    it("carries an evidence note on every entry in both files", () => {
      expect(rawEntries.map((e) => e.id)).toEqual(entries.map((e) => e.id));
      for (const e of rawEntries) {
        expect(e.evidence?.note?.trim().length ?? 0, e.id).toBeGreaterThan(0);
      }
    });

    it("follows PowerPyx on the police: Psycho may shoot on sight, Irredeemable will, neither lets you surrender", () => {
      const tier = (name: string) =>
        criminalProfile.tiers.find((t) => t.tier === name)?.effects ?? "";
      expect(tier("Psycho")).toMatch(/may shoot you on sight/);
      expect(tier("Irredeemable")).toMatch(/will shoot you on sight/);
      expect(tier("Psycho")).toMatch(/surrender/);
      expect(tier("Irredeemable")).toMatch(/surrender/);
      expect(tier("Irredeemable")).toMatch(/permanent/);
      for (const name of ["Professional", "Hardened", "Violent"]) {
        expect(tier(name), name).not.toMatch(/shoot/);
      }
    });

    // Flag creep: a row on the Romance screen needs a source that says it moves
    // the meter and an evidence line saying where (ADR 0019).
    it("flags exactly the researched rows, each with an evidence line", () => {
      const itemsDir = path.join(CURATED_DIR, "items");
      const rawItems = readdirSync(itemsDir)
        .filter((f) => f.endsWith(".yaml"))
        .flatMap(
          (file) =>
            (
              parse(readFileSync(path.join(itemsDir, file), "utf8")) as {
                items: {
                  id: string;
                  romance?: boolean;
                  evidence?: { note?: string };
                }[];
              }
            ).items,
        );
      const rawMissions = (
        parse(
          readFileSync(path.join(CURATED_DIR, "missions.yaml"), "utf8"),
        ) as {
          missions: {
            slug: string;
            romance?: boolean;
            evidence?: { note?: string };
          }[];
        }
      ).missions;
      expect(
        data.items
          .filter((i) => i.romance)
          .map((i) => i.id)
          .sort(),
      ).toEqual([
        "house-repairs",
        "relationship-before-sunset",
        "relationship-building",
        "share-news-with-lucia",
      ]);
      expect(
        data.optionalMissions.filter((o) => o.romance).map((o) => o.slug),
      ).toEqual(["buy-lucia-a-necklace"]);
      const flagged = [
        ...rawItems.filter((i) => i.romance).map((i) => [i.id, i.evidence]),
        ...rawMissions
          .filter((m) => m.romance)
          .map((m) => [m.slug, m.evidence]),
      ] as [string, { note?: string } | undefined][];
      expect(flagged).toHaveLength(5);
      for (const [id, evidence] of flagged) {
        expect(evidence?.note, id).toMatch(/romance: true/);
      }
    });
  });
});
