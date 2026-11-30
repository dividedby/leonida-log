import { describe, expect, it } from "vitest";
import { parseCurated, type CuratedData } from "./curated";
import { loadCurated } from "./curated-load";
import { statsHowTo } from "./stats";
import { fixtureRaw } from "./test-fixtures/curated";

type Entry = { visible_after_mission: string; area?: string };

/**
 * The fixture with hidden rules, training places and challenges at several
 * missions. Rules: Strength m1, Cardio m3, Focus m6. Training places: p1 (m1,
 * r1, $100), p2 (m5, r2, lost m7), p3 (m2, r1, Cardio, lost m4), p4 (m1, r1,
 * free, lost m2); the fixture's shops, safehouse, service, activity, landmark,
 * viewpoint and easter egg sit among them and are not places to train.
 * Challenges: ch1 (m1), ch2 (m6, d1), ch3 (m3). Areas: r1 m1, r2 m5, d1 m6.
 */
function howToData(): CuratedData {
  const raw = fixtureRaw();
  const base = raw.training;
  const rules = new Map(base.rules.map((r) => [r.stat, r]));
  const visible = (stat: string, mission: string) => {
    const rule = rules.get(stat);
    if (!rule) throw new Error(`no fixture rule ${stat}`);
    rule.visible_after_mission = mission;
  };
  visible("Cardio", "m3");
  visible("Focus", "m6");
  const sources = raw.pois.pois[0].sources;
  raw.pois.pois.push(
    {
      id: "p3",
      name: "Place p3",
      kind: "training",
      stats: ["Cardio"],
      fee: "$30",
      area: "r1",
      visible_after_mission: "m2",
      lost_at_mission: "m4",
      sources,
    },
    {
      id: "p4",
      name: "Place p4",
      kind: "training",
      stats: ["Strength"],
      fee: "Free",
      area: "r1",
      visible_after_mission: "m1",
      lost_at_mission: "m2",
      sources,
    },
  );
  base.challenges.push({
    id: "ch3",
    title: "Challenge ch3",
    requirement: "Do it thrice.",
    visible_after_mission: "m3",
    sources,
  });
  return parseCurated(raw);
}

const howTo = howToData();
const none = new Set<string>();

describe("statsHowTo", () => {
  it("shows only the rules reached, and locks the rest with the earliest unlock", () => {
    const view = statsHowTo(howTo, "m1", none);
    expect(view.rules.rows.map((r) => r.stat)).toEqual(["Strength"]);
    expect(view.rules.rows[0].line).toBe("How Strength rises.");
    expect(view.rules.locked).toEqual({ count: 2, unlockTitle: "Mission m3" });
  });

  it("lists rules in file order and drops the locked row once all show", () => {
    const view = statsHowTo(howTo, "m6", none);
    expect(view.rules.rows.map((r) => r.stat)).toEqual([
      "Strength",
      "Cardio",
      "Focus",
    ]);
    expect(view.rules.locked).toBeNull();
  });

  it("shows a place with its stats, fee, visible area and countdown", () => {
    const view = statsHowTo(howTo, "m1", none);
    expect(view.places.rows).toEqual([
      {
        id: "p1",
        name: "Place p1",
        stats: ["Strength"],
        fee: "$100",
        area: { slug: "r1", name: "Region One" },
        countdownLabel: null,
        closes: { state: "never" },
      },
      {
        id: "p4",
        name: "Place p4",
        stats: ["Strength"],
        fee: "Free",
        area: { slug: "r1", name: "Region One" },
        countdownLabel: "Do this before your next story mission",
        closes: { state: "open", missions: 1 },
      },
    ]);
    expect(view.places.locked).toEqual({ count: 2, unlockTitle: "Mission m2" });
  });

  it.each([
    { current: "m2", label: "Closes in 2 missions" },
    { current: "m3", label: "Do this before your next story mission" },
  ])(
    "counts a place down from the current mission ($current)",
    ({ current, label }) => {
      const p3 = statsHowTo(howTo, current, none).places.rows.find(
        (r) => r.id === "p3",
      );
      expect(p3?.countdownLabel).toBe(label);
    },
  );

  it("leaves out a closed place, and does not count it as locked", () => {
    const view = statsHowTo(howTo, "m4", none);
    expect(view.places.rows.map((r) => r.id)).toEqual(["p1"]);
    expect(view.places.locked).toEqual({ count: 1, unlockTitle: "Mission m5" });
  });

  it("shows a later place with its area tag and countdown", () => {
    const p2 = statsHowTo(howTo, "m5", none).places.rows.find(
      (r) => r.id === "p2",
    );
    expect(p2).toMatchObject({
      area: { slug: "r2", name: "Region Two" },
      stats: ["Strength", "Cardio"],
      countdownLabel: "Closes in 2 missions",
    });
  });

  it("hides an entry whose area is hidden even when its mission is reached", () => {
    const placed = structuredClone(howTo);
    const ch1 = placed.training.challenges.find((c) => c.id === "ch1");
    const p1 = placed.pois.find((p) => p.id === "p1");
    const strength = placed.training.rules.find((r) => r.stat === "Strength");
    if (!ch1 || !p1 || !strength) throw new Error("fixture changed");
    ch1.area = p1.area = strength.area = "d1";
    const view = statsHowTo(placed, "m5", none);
    expect(view.challenges.rows.map((c) => c.id)).toEqual(["ch3"]);
    expect(view.places.rows.map((p) => p.id)).not.toContain("p1");
    expect(view.rules.rows.map((r) => r.stat)).not.toContain("Strength");
    // The unlock is the area's mission (m6), not the entry's own (m1).
    expect(view.rules.locked).toEqual({ count: 2, unlockTitle: "Mission m6" });
    expect(statsHowTo(placed, "m6", none).challenges.rows).toHaveLength(3);
  });

  it("reads training POIs only: no other kind is listed, and none counts as locked", () => {
    const others = howTo.pois.filter((p) => p.kind !== "training");
    expect(others.length).toBeGreaterThan(3);
    for (const current of howTo.missions) {
      const json = JSON.stringify(statsHowTo(howTo, current.slug, none));
      for (const poi of others) {
        expect(json, `${current.slug}: ${poi.id}`).not.toContain(poi.name);
        expect(json, `${current.slug}: ${poi.id}`).not.toContain(`"${poi.id}"`);
      }
    }
    // The activity ac1 shows at m2 and the safehouse sf1 at m3, but only the
    // training places p3 (m2) and p2 (m5) are counted at m1.
    expect(statsHowTo(howTo, "m1", none).places.locked).toEqual({
      count: 2,
      unlockTitle: "Mission m2",
    });
    // Shop sh2 and the rest are still hidden at m4: p2 alone is the count.
    expect(statsHowTo(howTo, "m4", none).places.locked).toEqual({
      count: 1,
      unlockTitle: "Mission m5",
    });
    expect(statsHowTo(howTo, "m5", none).places.locked).toBeNull();
  });

  it("carries each visible challenge's checked state and done/total", () => {
    const view = statsHowTo(howTo, "m3", new Set(["ch3", "a"]));
    expect(view.challenges.rows).toEqual([
      {
        id: "ch1",
        title: "Challenge ch1",
        requirement: "Do it once.",
        checked: false,
      },
      {
        id: "ch3",
        title: "Challenge ch3",
        requirement: "Do it thrice.",
        checked: true,
      },
    ]);
    expect(view.challenges.done).toBe(1);
    expect(view.challenges.total).toBe(2);
    expect(view.challenges.locked).toEqual({
      count: 1,
      unlockTitle: "Mission m6",
    });
  });

  it("counts a tick on a still-hidden challenge nowhere", () => {
    const view = statsHowTo(howTo, "m1", new Set(["ch2", "ch3"]));
    expect(view.challenges.done).toBe(0);
    expect(view.challenges.total).toBe(1);
    expect(view.challenges.rows.map((c) => c.id)).toEqual(["ch1"]);
  });

  it("has no locked rows once everything shows", () => {
    const view = statsHowTo(howTo, "m6", none);
    expect(view.challenges.locked).toBeNull();
    expect(view.challenges.total).toBe(3);
  });

  it("throws on an unknown or optional current mission", () => {
    expect(() => statsHowTo(howTo, "nope", none)).toThrow(/nope/);
    expect(() => statsHowTo(howTo, "o1", none)).toThrow(/o1/);
  });
});

const real = loadCurated();

/**
 * Runs every main mission as the current one over `data`, with every
 * challenge ticked, and fails on anything past the current mission: a later
 * mission or optional title or slug (except each section's one unlock title),
 * a later area's name or slug, a hidden or closed entry's text or id, or a
 * count other than the section's locked count with its unlock mission. The
 * expectations are worked out here from the raw data, not through the gates.
 */
function sweep(data: CuratedData) {
  const missionOrder = new Map(data.missions.map((m) => [m.slug, m.order]));
  const orderOf = (slug: string) => missionOrder.get(slug) ?? Infinity;
  const showsAt = (e: Entry) =>
    Math.max(
      orderOf(e.visible_after_mission),
      e.area === undefined
        ? 0
        : orderOf(
            data.areas.find((a) => a.slug === e.area)?.visible_after_mission ??
              "",
          ),
    );
  const everyChallenge = new Set(data.training.challenges.map((c) => c.id));

  for (const current of data.missions) {
    const where = `at ${current.slug}`;
    const shown = <T extends Entry>(list: T[]) =>
      list.filter((e) => showsAt(e) <= current.order);
    const hidden = <T extends Entry>(list: T[]) =>
      list.filter((e) => showsAt(e) > current.order);
    const lockedOf = (list: Entry[]) => {
      if (list.length === 0) return null;
      const unlocksAt = Math.min(...list.map(showsAt));
      return {
        count: list.length,
        unlockTitle: data.missions.find((m) => m.order === unlocksAt)?.title,
      };
    };

    const rules = shown(data.training.rules);
    const trainingPois = data.pois.filter((p) => p.kind === "training");
    const places = shown(trainingPois).filter(
      (p) =>
        p.lost_at_mission === undefined ||
        orderOf(p.lost_at_mission) > current.order,
    );
    const challenges = shown(data.training.challenges);

    const view = statsHowTo(data, current.slug, everyChallenge);
    expect(
      view.rules.rows.map((r) => r.stat),
      where,
    ).toEqual(rules.map((r) => r.stat));
    expect(
      view.places.rows.map((p) => p.id),
      where,
    ).toEqual(places.map((p) => p.id));
    expect(
      view.challenges.rows.map((c) => c.id),
      where,
    ).toEqual(challenges.map((c) => c.id));
    expect(view.challenges.total, where).toBe(challenges.length);
    expect(view.challenges.done, where).toBe(challenges.length);
    expect(view.rules.locked, where).toEqual(
      lockedOf(hidden(data.training.rules)),
    );
    expect(view.places.locked, where).toEqual(lockedOf(hidden(trainingPois)));
    expect(view.challenges.locked, where).toEqual(
      lockedOf(hidden(data.training.challenges)),
    );

    const full = JSON.stringify(view);
    // The unlock title is the one later mission a section may name.
    const withoutUnlocks = JSON.stringify({
      rules: { ...view.rules, locked: null },
      places: { ...view.places, locked: null },
      challenges: { ...view.challenges, locked: null },
    });
    for (const m of data.missions.filter((m) => m.order > current.order)) {
      expect(withoutUnlocks, `${where} leaks ${m.slug}`).not.toContain(m.title);
      expect(withoutUnlocks, `${where} leaks ${m.slug}`).not.toContain(
        `"${m.slug}"`,
      );
    }
    for (const o of data.optionalMissions.filter(
      (o) => o.opensOrder > current.order,
    )) {
      expect(full, `${where} leaks ${o.slug}`).not.toContain(o.title);
      expect(full, `${where} leaks ${o.slug}`).not.toContain(`"${o.slug}"`);
    }
    for (const a of data.areas.filter(
      (a) => orderOf(a.visible_after_mission) > current.order,
    )) {
      expect(full, `${where} leaks area ${a.slug}`).not.toContain(a.name);
      expect(full, `${where} leaks area ${a.slug}`).not.toContain(
        `"${a.slug}"`,
      );
    }

    // What isn't shown: hidden entries, and a closed place. Text a shown entry
    // also carries is no leak (the fixture's requirements repeat).
    const showing = [
      ...rules.map((r) => r.line),
      ...places.flatMap((p) => [p.name, p.fee ?? ""]),
      ...challenges.flatMap((c) => [c.title, c.requirement]),
    ];
    const notShown = [
      ...data.training.rules
        .filter((r) => !rules.includes(r))
        .map((r) => ({ id: undefined, text: [r.line] })),
      ...trainingPois
        .filter((p) => !places.includes(p))
        .map((p) => ({ id: p.id, text: [p.name, p.fee ?? ""] })),
      ...hidden(data.training.challenges).map((c) => ({
        id: c.id,
        text: [c.title, c.requirement],
      })),
    ];
    for (const entry of notShown) {
      for (const text of entry.text) {
        if (text === "" || showing.includes(text)) continue;
        expect(full, `${where} leaks "${text}"`).not.toContain(text);
      }
      if (entry.id !== undefined) {
        expect(full, `${where} leaks id ${entry.id}`).not.toContain(
          `"${entry.id}"`,
        );
      }
    }
  }
}

describe("statsHowTo leaks", { timeout: 120_000 }, () => {
  it("names nothing past the current mission on the fixture, every mission", () => {
    sweep(howTo);
  });

  it("names nothing past the current mission on the real data, every mission", () => {
    sweep(real);
  });

  it("has entries hidden past the first mission in both data sets", () => {
    // all-prologue data would prove nothing on its own
    for (const data of [howTo, real]) {
      const first = data.missions[0].slug;
      const later = [
        ...data.pois.filter((p) => p.kind === "training"),
        ...data.training.challenges,
      ].filter((e) => e.visible_after_mission !== first);
      expect(later.length).toBeGreaterThan(0);
    }
  });
});
