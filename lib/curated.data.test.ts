import { describe, expect, it } from "vitest";
import { normalizeAreaName, trainingTexts } from "./curated";
import { loadCurated } from "./curated-load";
import { gateOptionals, safeToLeave } from "./gates";
import { areaTextLeaks } from "./area-text";
import { itemTitleLeaks } from "./item-text";
import { trainingMissionTitleLeaks } from "./training-text";

// Fails on any invalid edit to data/curated.
describe("real curated data", () => {
  const data = loadCurated();

  it("has 5 chapters with 22/11/26/26/7 missions (92 total)", () => {
    expect(data.chapters.map((c) => c.missionCount)).toEqual([
      22, 11, 26, 26, 7,
    ]);
    expect(data.missions).toHaveLength(92);
  });

  it("has Tourist Trap (20), Checking Out (33), The Cartel Heist (59) and Sunset (84) as gates, each with checklist items", () => {
    const order = (mission: string) =>
      data.gates.find((g) => g.mission === mission)?.order;
    expect(order("tourist-trap")).toBe(20);
    expect(order("checking-out")).toBe(33);
    expect(order("the-cartel-heist")).toBe(59);
    expect(order("sunset")).toBe(84);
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
      expect(rows("tourist-trap", "clean-up-after-donnie")).not.toContain(
        errand,
      );
    }
    expect(rows("tourist-trap", "clean-up-after-donnie")).toContain(
      "buy-lucia-a-necklace",
    );
    expect(rows("sunset", "party-hard")).toContain("bad-driver");
  });

  it("shows Clock Out and Ring the Bell! while Swamped is current, not before", () => {
    const gate = data.gates.find((g) => g.mission === "tourist-trap");
    if (!gate) throw new Error("no gate tourist-trap");
    const rows = (current: string) =>
      gateOptionals(data, gate, current).map((r) => r.mission.slug);
    expect(rows("swamped")).toEqual(
      expect.arrayContaining(["clock-out", "ring-the-bell"]),
    );
    expect(rows("day-release")).not.toContain("clock-out");
    expect(rows("day-release")).not.toContain("ring-the-bell");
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
    ["pool-day", "the-last-mile-passing-the-torch", false],
    ["sunset", "thats-where-the-money-is", true],
    ["vcia-takedown", "thats-where-the-money-is", false],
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
      "first-impressions",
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
  it("no item text names a mission after its visible_after_mission, except its own gate", () => {
    const order = new Map(data.missions.map((m) => [m.slug, m.order]));
    const leaks: string[] = [];
    for (const item of data.items) {
      const visible = order.get(item.visible_after_mission) ?? 0;
      const banned = [
        ...data.missions
          .filter((m) => m.order > visible && m.slug !== item.before_gate)
          .map((m) => m.title),
        ...offListLate,
      ];
      const text = norm(`${item.title} ${item.how_to} ${item.location ?? ""}`);
      for (const title of banned) {
        if (text.includes(norm(title))) {
          leaks.push(`${item.id} names ${title}`);
        }
      }
    }
    expect(leaks).toEqual([]);
  });

  it("no item text names an optional mission before the item's visible_after_mission", () => {
    const order = new Map(data.missions.map((m) => [m.slug, m.order]));
    const leaks: string[] = [];
    for (const item of data.items) {
      const visible = order.get(item.visible_after_mission) ?? 0;
      const text = norm(`${item.title} ${item.how_to} ${item.location ?? ""}`);
      for (const o of data.optionalMissions) {
        if (o.opensOrder > visible && text.includes(norm(o.title))) {
          leaks.push(`${item.id} names ${o.title}`);
        }
      }
    }
    expect(leaks).toEqual([]);
  });

  it("no optional mission's title or note names a main mission after its opens_after, except its gate", () => {
    const leaks: string[] = [];
    for (const o of data.optionalMissions) {
      const gate = data.gates.find(
        (g) => o.closesOrder !== null && g.order >= o.closesOrder,
      );
      const banned = [
        ...data.missions
          .filter((m) => m.order > o.opensOrder && m.slug !== gate?.mission)
          .map((m) => m.title),
        ...offListLate,
      ];
      const text = norm(`${o.title} ${o.note ?? ""}`);
      for (const title of banned) {
        if (text.includes(norm(title))) leaks.push(`${o.slug} names ${title}`);
      }
    }
    expect(leaks).toEqual([]);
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
    const titles = [...data.missions, ...data.optionalMissions].map(
      (m) => m.title,
    );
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
    const { rules, places, challenges } = data.training;
    const order = new Map(data.missions.map((m) => [m.slug, m.order]));
    const texts = trainingTexts(data.training);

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

    it("has a place for each of the nine gyms, the Rodgers Ranch loop, the motel pool weights and Jason's deck", () => {
      expect(places).toHaveLength(12);
      const gyms = places.filter((p) => p.stats.some((s) => s !== "Focus"));
      expect(gyms).toHaveLength(11);
    });

    it("shows the higher fee where sources split: Zenith at $900, not $750", () => {
      expect(places.find((p) => p.id === "zenith-gym")?.fee).toBe("$900");
    });

    it("counts down the places that go away: Jason's deck and the motel pool weights", () => {
      const lost = (id: string) =>
        places.find((p) => p.id === id)?.lost_at_mission;
      expect(lost("jason-back-deck")).toBe("tourist-trap");
      expect(lost("starlet-motel-pool")).toBe("checking-out");
      expect(
        places.filter((p) => p.lost_at_mission !== undefined),
      ).toHaveLength(2);
    });

    it("gates the gyms after Welcome to Vice City, and Ajax after Making Gainz", () => {
      const after = (id: string) =>
        order.get(
          places.find((p) => p.id === id)?.visible_after_mission ?? "",
        ) ?? 0;
      const first = order.get("welcome-to-vice-city") as number;
      for (const id of [
        "muscle-sands",
        "grand-majestic-gym",
        "vice-seven-gym",
        "dynamix-fitness",
        "venus-fitness",
        "zenith-gym",
        "aichi-outdoor-gym",
        "y-hotel-fitness-club",
      ]) {
        expect(after(id), id).toBe(first);
      }
      expect(after("ajax-gym")).toBe(order.get("making-gainz"));
    });

    it("cites at least one source on every place and challenge", () => {
      for (const entry of [...places, ...challenges]) {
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
});
