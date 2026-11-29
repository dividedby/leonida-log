import { describe, expect, it } from "vitest";
import { parseCurated, type CuratedData } from "./curated";
import { loadCurated } from "./curated-load";
import { trophiesView, trophyDetail } from "./trophies";
import { fixtureRaw } from "./test-fixtures/curated";

type Obj = Record<string, unknown>;

/**
 * The fixture with hidden trophies and hidden links. Every trophy has its own
 * requirement. Items: a (m1, General), c (m3, Vehicles), d (m5, Money, area
 * r2), e (m7); optionals o3 (opens m2), o4 (opens m5). Trophies: tr1 (collect,
 * m1), tr2 (side, m3, links a o3), tr3 (story, m5), tr4 (activity, m7, links d
 * o4), tr5 (side, m1, links a c o3 d o4, so it has hidden links early), tr6
 * (activity, m1, link e, which is hidden until m7).
 */
function trophyData(): CuratedData {
  const raw = fixtureRaw();
  const items = Object.values(raw.itemFiles).flatMap((f) => f.items);
  const itemOf = (id: string): Obj => {
    const found = items.find((i) => i.id === id);
    if (!found) throw new Error(`no fixture item ${id}`);
    return found;
  };
  itemOf("c").category = "Vehicles";
  itemOf("d").category = "Money";
  itemOf("d").area = "r2";

  const list = raw.trophies.trophies;
  const base = list[0];
  list.push(
    {
      ...base,
      id: "tr5",
      name: "Trophy tr5",
      kind: "side",
      visible_after_mission: "m1",
      links: ["a", "c", "o3", "d", "o4"],
    },
    {
      ...base,
      id: "tr6",
      name: "Trophy tr6",
      kind: "activity",
      visible_after_mission: "m1",
      links: ["e"],
    },
  );
  for (const t of list) t.requirement = `Requirement of ${t.id}.`;
  return parseCurated(raw);
}

const data = trophyData();
const none = new Set<string>();

describe("trophiesView", () => {
  it("shows only the visible trophies in the four sections, in order", () => {
    const view = trophiesView(data, "m1", none);
    expect(view.sections.map((s) => [s.kind, s.title])).toEqual([
      ["story", "Story"],
      ["side", "Side jobs"],
      ["activity", "Activities and challenges"],
      ["collect", "Collect and complete"],
    ]);
    expect(view.sections.map((s) => s.rows.map((r) => r.id))).toEqual([
      [],
      ["tr5"],
      ["tr6"],
      ["tr1"],
    ]);
  });

  it("carries each row's name, grade, requirement and checked state", () => {
    const view = trophiesView(data, "m1", new Set(["tr1"]));
    const collect = view.sections.find((s) => s.kind === "collect");
    expect(collect?.rows).toEqual([
      {
        id: "tr1",
        name: "Trophy tr1",
        grade: "Bronze",
        requirement: "Requirement of tr1.",
        checked: true,
        linked: null,
        href: null,
      },
    ]);
  });

  it.each([
    {
      current: "m1",
      locked: [
        { count: 1, unlockTitle: "Mission m5" },
        { count: 1, unlockTitle: "Mission m3" },
        { count: 1, unlockTitle: "Mission m7" },
        null,
      ],
    },
    {
      current: "m3",
      locked: [
        { count: 1, unlockTitle: "Mission m5" },
        null,
        { count: 1, unlockTitle: "Mission m7" },
        null,
      ],
    },
    { current: "m8", locked: [null, null, null, null] },
  ])(
    "locks each section's hidden trophies with its own count and unlock ($current)",
    ({ current, locked }) => {
      const view = trophiesView(data, current, none);
      expect(view.sections.map((s) => s.locked)).toEqual(locked);
    },
  );

  it("counts the header and each section over visible trophies only", () => {
    const view = trophiesView(
      data,
      "m3",
      new Set(["tr1", "tr2", "tr4", "tr3"]),
    );
    // tr3 and tr4 are hidden: their ticks count nowhere
    expect(view.header).toEqual({ earned: 2, visible: 4 });
    expect(view.sections.map((s) => [s.kind, s.done, s.total])).toEqual([
      ["story", 0, 0],
      ["side", 1, 2],
      ["activity", 0, 1],
      ["collect", 1, 1],
    ]);
  });

  it("leaves out a section with no visible rows and nothing locked", () => {
    const noCollect = structuredClone(data);
    noCollect.trophies = noCollect.trophies.filter((t) => t.kind !== "collect");
    const view = trophiesView(noCollect, "m1", none);
    expect(view.sections.map((s) => s.kind)).toEqual([
      "story",
      "side",
      "activity",
    ]);
    const noTr3 = structuredClone(noCollect);
    noTr3.trophies = noTr3.trophies.filter((t) => t.kind !== "story");
    expect(trophiesView(noTr3, "m1", none).sections.map((s) => s.kind)).toEqual(
      ["side", "activity"],
    );
  });

  it("counts linked progress over visible links only", () => {
    // tr5 links a c o3 d o4: at m2 a and o3 are visible, c d o4 are not
    const view = trophiesView(data, "m2", new Set(["a", "c", "d", "o4"]));
    const tr5 = view.sections
      .flatMap((s) => s.rows)
      .find((r) => r.id === "tr5");
    expect(tr5?.linked).toEqual({ done: 1, total: 2 });
    expect(tr5?.href).toBe("/more/trophies/tr5");
  });

  it("has no linked progress or detail link while no link is visible", () => {
    // tr6's only link, e, is hidden until m7
    const row = (current: string) =>
      trophiesView(data, current, none)
        .sections.flatMap((s) => s.rows)
        .find((r) => r.id === "tr6");
    expect(row("m6")).toMatchObject({ linked: null, href: null });
    expect(row("m7")).toMatchObject({
      linked: { done: 0, total: 1 },
      href: "/more/trophies/tr6",
    });
  });

  it("never ticks a trophy as a side effect of its links", () => {
    const view = trophiesView(data, "m8", new Set(["d", "o4"]));
    const tr4 = view.sections
      .flatMap((s) => s.rows)
      .find((r) => r.id === "tr4");
    expect(tr4).toMatchObject({
      checked: false,
      linked: { done: 2, total: 2 },
    });
  });

  it("throws on an unknown or optional current mission", () => {
    expect(() => trophiesView(data, "nope", none)).toThrow(/nope/);
    expect(() => trophiesView(data, "o1", none)).toThrow(/o1/);
  });
});

describe("trophyDetail", () => {
  it.each([
    { id: "tr3", current: "m4", why: "hidden" },
    { id: "nope", current: "m8", why: "unknown" },
    { id: "a", current: "m8", why: "an item id" },
    { id: "o3", current: "m8", why: "an optional mission slug" },
  ])("is null for $why ($id at $current)", ({ id, current }) => {
    expect(trophyDetail(data, current, none, id)).toBeNull();
  });

  it("carries the trophy, its checked state and linked progress", () => {
    const detail = trophyDetail(data, "m3", new Set(["tr2", "a"]), "tr2");
    expect(detail).toMatchObject({
      id: "tr2",
      name: "Trophy tr2",
      grade: "Bronze",
      requirement: "Requirement of tr2.",
      checked: true,
      linked: { done: 1, total: 2 },
      lockedLinks: null,
    });
  });

  it("groups the visible linked entries by category in the checklist's order", () => {
    // tr5 at m8: c Vehicles, d Money, a General, then the optionals
    const detail = trophyDetail(data, "m8", new Set(["d", "o4"]), "tr5");
    expect(
      detail?.groups.map((g) => [g.key, g.title, g.done, g.total]),
    ).toEqual([
      ["category-Vehicles", "Vehicles", 0, 1],
      ["category-Money", "Money", 1, 1],
      ["category-General", "General", 0, 1],
      ["optional", "Optional missions", 1, 2],
    ]);
    expect(detail?.groups.map((g) => g.rows.map((r) => r.id))).toEqual([
      ["c"],
      ["d"],
      ["a"],
      ["o3", "o4"],
    ]);
  });

  it("gives each linked entry the checklist's row shape", () => {
    const detail = trophyDetail(data, "m5", new Set(["d"]), "tr5");
    const money = detail?.groups.find((g) => g.key === "category-Money");
    expect(money?.rows).toEqual([
      {
        id: "d",
        title: "Item d",
        checked: true,
        chips: [],
        href: "/checklist/item/d",
        disabled: false,
        area: { slug: "r2", name: "Region Two" },
      },
    ]);
    const a = detail?.groups.flatMap((g) => g.rows).find((r) => r.id === "a");
    // a closes never; c (lost at none) too; the optional o3 closes at m7
    expect(a?.chips).toEqual([]);
    const o3 = detail?.groups.flatMap((g) => g.rows).find((r) => r.id === "o3");
    expect(o3?.chips).toEqual([
      { variant: "soon-lost", text: "Soon lost" },
      { variant: "countdown", text: "Closes in 2 missions" },
    ]);
  });

  it("leaves hidden links out and counts them in one LockedRow", () => {
    // tr5 at m1: a is visible; c (m3), o3 (m2), d (m5), o4 (m5) are not
    const detail = trophyDetail(data, "m1", new Set(["a", "c", "d"]), "tr5");
    expect(detail?.groups.flatMap((g) => g.rows.map((r) => r.id))).toEqual([
      "a",
    ]);
    expect(detail?.linked).toEqual({ done: 1, total: 1 });
    expect(detail?.lockedLinks).toEqual({
      count: 4,
      unlockTitle: "Mission m2",
    });
  });

  it("has no groups, no linked progress and a LockedRow while every link is hidden", () => {
    const detail = trophyDetail(data, "m1", none, "tr6");
    expect(detail).toMatchObject({
      linked: null,
      groups: [],
      lockedLinks: { count: 1, unlockTitle: "Mission m7" },
    });
  });

  it("has no groups and no LockedRow for a trophy with no links", () => {
    const detail = trophyDetail(data, "m1", none, "tr1");
    expect(detail).toMatchObject({
      linked: null,
      groups: [],
      lockedLinks: null,
    });
  });

  it("marks a closed, unticked linked entry disabled and keeps a ticked one live", () => {
    // o3 closes at m7: standing on m7 it is closed
    const open = trophyDetail(data, "m7", none, "tr5");
    const closed = open?.groups
      .flatMap((g) => g.rows)
      .find((r) => r.id === "o3");
    expect(closed).toMatchObject({ disabled: true, chips: [] });
    const ticked = trophyDetail(data, "m7", new Set(["o3"]), "tr5");
    const kept = ticked?.groups
      .flatMap((g) => g.rows)
      .find((r) => r.id === "o3");
    expect(kept).toMatchObject({ disabled: false, checked: true });
  });

  describe("sources", () => {
    const withSources = (sources: { url: string; title: string }[]) => {
      const raw = fixtureRaw();
      const entry = raw.trophies.trophies.find((t) => t.id === "tr2");
      if (!entry) throw new Error("no fixture trophy tr2");
      entry.sources = sources.map((s) => ({ ...s, accessed: "2026-11-25" }));
      return parseCurated(raw);
    };
    const sourced = withSources([
      { url: "https://example.com/safe", title: "A safe guide" },
      { url: "https://example.com/g", title: "Walkthrough for Mission m6" },
      { url: "https://example.com/mission-m3", title: "Its own gate m3" },
      { url: "https://example.com/o4", title: "Optional o4 guide" },
    ]);

    it("withholds a source naming a later mission or an unopened optional, as on an item", () => {
      const sources = trophyDetail(sourced, "m3", none, "tr2")?.sources;
      expect(sources?.map((s) => s.title)).toEqual([
        "A safe guide",
        "Its own gate m3",
      ]);
      expect(sources?.[0]).toEqual({
        title: "A safe guide",
        url: "https://example.com/safe",
      });
    });

    it("shows the withheld source once its mission is reached", () => {
      const titles = trophyDetail(sourced, "m8", none, "tr2")?.sources.map(
        (s) => s.title,
      );
      expect(titles).toEqual([
        "A safe guide",
        "Walkthrough for Mission m6",
        "Its own gate m3",
        "Optional o4 guide",
      ]);
    });
  });
});

const real = loadCurated();

type Gated = { visible_after_mission: string };

/**
 * Runs every main mission as the current one over `data`, with every trophy,
 * item and optional mission ticked, and fails on anything past the current
 * mission: a hidden trophy's name, requirement or id, a hidden link's id or
 * title, a later mission or optional title (except each LockedRow's unlock
 * title), a later area's name or slug, or a count other than the section's or
 * the trophy's own. Expectations come from the raw `visible_after_mission`
 * values and the optional missions' anchors, not through the gates under test.
 */
function sweep(data: CuratedData) {
  const orderOf = new Map(data.missions.map((m) => [m.slug, m.order]));
  const order = (slug: string) => orderOf.get(slug) ?? Infinity;
  const titleAt = (n: number) =>
    data.missions.find((m) => m.order === n)?.title;
  const lockedOf = (list: number[]) =>
    list.length === 0
      ? null
      : { count: list.length, unlockTitle: titleAt(Math.min(...list)) };

  const itemAt = new Map<string, number>([
    ...data.items.map((i): [string, number] => [
      i.id,
      order(i.visible_after_mission),
    ]),
    ...data.optionalMissions.map((o): [string, number] => [
      o.slug,
      order(o.opensAnchor),
    ]),
  ]);
  const titleOf = new Map<string, string>([
    ...data.items.map((i): [string, string] => [i.id, i.title]),
    ...data.optionalMissions.map((o): [string, string] => [o.slug, o.title]),
  ]);
  const everything = new Set([
    ...data.trophies.map((t) => t.id),
    ...itemAt.keys(),
  ]);
  const kinds = ["story", "side", "activity", "collect"] as const;

  for (const current of data.missions) {
    const where = `at ${current.slug}`;
    const showsAt = (t: Gated) => order(t.visible_after_mission);
    const shown = data.trophies.filter((t) => showsAt(t) <= current.order);
    const hidden = data.trophies.filter((t) => showsAt(t) > current.order);

    const view = trophiesView(data, current.slug, everything);
    expect(view.header, where).toEqual({
      earned: shown.length,
      visible: shown.length,
    });
    // A kind with any trophy, visible or not, has a section.
    const expectedKinds = kinds.filter((k) =>
      data.trophies.some((t) => t.kind === k),
    );
    expect(
      view.sections.map((s) => s.kind),
      where,
    ).toEqual(expectedKinds);
    for (const s of view.sections) {
      const inKind = shown.filter((t) => t.kind === s.kind);
      expect(
        s.rows.map((r) => r.id),
        `${where} ${s.kind}`,
      ).toEqual(inKind.map((t) => t.id));
      expect([s.done, s.total], `${where} ${s.kind}`).toEqual([
        inKind.length,
        inKind.length,
      ]);
      expect(s.locked, `${where} ${s.kind}`).toEqual(
        lockedOf(
          hidden.filter((t) => t.kind === s.kind).map((t) => showsAt(t)),
        ),
      );
      for (const r of s.rows) {
        const trophy = data.trophies.find((t) => t.id === r.id);
        const links = (trophy?.links ?? []).filter(
          (l) => (itemAt.get(l) ?? Infinity) <= current.order,
        );
        expect(r.linked, `${where} ${r.id}`).toEqual(
          links.length === 0
            ? null
            : { done: links.length, total: links.length },
        );
      }
    }

    const laterTitles = [
      ...data.missions.filter((m) => m.order > current.order),
      ...data.optionalMissions.filter((o) => o.opensOrder > current.order),
    ].map((m) => m.title);
    const laterAreas = data.areas.filter(
      (a) => order(a.visible_after_mission) > current.order,
    );
    const noLater = (json: string, label: string) => {
      for (const title of laterTitles) {
        expect(json, `${label} leaks ${title}`).not.toContain(title);
      }
      for (const m of data.missions.filter((m) => m.order > current.order)) {
        expect(json, `${label} leaks ${m.slug}`).not.toContain(`"${m.slug}"`);
      }
      for (const o of data.optionalMissions.filter(
        (o) => o.opensOrder > current.order,
      )) {
        expect(json, `${label} leaks ${o.slug}`).not.toContain(`"${o.slug}"`);
      }
      for (const a of laterAreas) {
        expect(json, `${label} leaks area ${a.slug}`).not.toContain(a.name);
        expect(json, `${label} leaks area ${a.slug}`).not.toContain(
          `"${a.slug}"`,
        );
      }
    };

    // Names of what is on show: hidden text a shown trophy repeats is no leak.
    const showing = shown.flatMap((t) => [t.name, t.requirement]);
    const noHiddenTrophy = (json: string, label: string) => {
      for (const t of hidden) {
        for (const text of [t.name, t.requirement]) {
          if (showing.includes(text)) continue;
          expect(json, `${label} leaks "${text}"`).not.toContain(text);
        }
        expect(json, `${label} leaks id ${t.id}`).not.toContain(`"${t.id}"`);
        expect(json, `${label} leaks id ${t.id}`).not.toContain(`/${t.id}"`);
      }
    };

    // The only mission a LockedRow may name is its unlock title.
    const listView = JSON.stringify({
      ...view,
      sections: view.sections.map((s) => ({ ...s, locked: null })),
    });
    noLater(listView, `${where} list`);
    noHiddenTrophy(JSON.stringify(view), `${where} list`);
    // The list names no item or optional at all, only counts.
    for (const id of titleOf.keys()) {
      expect(JSON.stringify(view), `${where} list leaks ${id}`).not.toContain(
        `"${id}"`,
      );
    }

    for (const t of data.trophies) {
      const label = `${where} detail ${t.id}`;
      const detail = trophyDetail(data, current.slug, everything, t.id);
      if (showsAt(t) > current.order) {
        expect(detail, label).toBeNull();
        continue;
      }
      expect(detail, label).not.toBeNull();
      if (!detail) continue;
      const visibleLinks = t.links.filter(
        (l) => (itemAt.get(l) ?? Infinity) <= current.order,
      );
      const hiddenLinks = t.links.filter(
        (l) => (itemAt.get(l) ?? Infinity) > current.order,
      );
      expect(detail.linked, label).toEqual(
        visibleLinks.length === 0
          ? null
          : { done: visibleLinks.length, total: visibleLinks.length },
      );
      expect(
        detail.groups.flatMap((g) => g.rows.map((r) => r.id)).sort(),
        label,
      ).toEqual([...visibleLinks].sort());
      expect(detail.lockedLinks, label).toEqual(
        lockedOf(hiddenLinks.map((l) => itemAt.get(l) as number)),
      );

      const json = JSON.stringify(detail);
      noLater(JSON.stringify({ ...detail, lockedLinks: null }), label);
      noHiddenTrophy(json, label);
      for (const l of hiddenLinks) {
        expect(json, `${label} leaks link ${l}`).not.toContain(`"${l}"`);
        expect(json, `${label} leaks link ${l}`).not.toContain(`/${l}"`);
        // A title that is part of the trophy's own text or a shown link's is no leak.
        const title = titleOf.get(l) as string;
        const own = [
          t.name,
          t.requirement,
          ...visibleLinks.map((v) => titleOf.get(v) as string),
        ];
        if (own.some((text) => text.includes(title))) continue;
        expect(json, `${label} leaks link ${l}`).not.toContain(title);
      }
    }
  }
}

describe("trophy leaks", { timeout: 120_000 }, () => {
  it("names nothing past the current mission on the fixture, every mission", () => {
    sweep(data);
  });

  it("names nothing past the current mission on the real data, every mission", () => {
    sweep(real);
  });

  it("has trophies and links hidden past the first mission in both data sets", () => {
    // all-prologue data would prove nothing on its own
    for (const d of [data, real]) {
      const first = d.missions[0].slug;
      expect(d.trophies.some((t) => t.visible_after_mission !== first)).toBe(
        true,
      );
      expect(d.trophies.some((t) => t.links.length > 0)).toBe(true);
    }
  });
});
