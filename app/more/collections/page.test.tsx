import { parse } from "node-html-parser";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { collectionsView } from "@/lib/collections";
import type { CuratedData } from "@/lib/curated";
import { loadCurated } from "@/lib/curated-load";
import {
  fixtureData,
  sectionData,
  spotData,
} from "@/lib/test-fixtures/curated";
import { bannedAt, mixedChecked } from "@/lib/test-fixtures/hidden";
import { thrownDigest } from "@/lib/test-fixtures/next";

const real = loadCurated();
const fixture = fixtureData();
const state = vi.hoisted(() => ({
  data: null as unknown as CuratedData,
  current: null as string | null,
  counts: new Map<string, number>(),
  checked: new Set<string>(),
}));

vi.mock("server-only", () => ({}));
vi.mock("./actions", () => ({ setCollectibleCount: vi.fn() }));
vi.mock("@/lib/server/data", () => ({
  getCurated: () => state.data,
  getRepository: () => ({
    getProgress: () => ({
      currentMission: state.current,
    }),
    collectibleCounts: () => state.counts,
    checkedItemIds: () => state.checked,
  }),
}));

const { default: Collections } = await import("./page");
const pageModule = await import("./page");

const render = () => renderToStaticMarkup(Collections());

/** What React writes for text: the same escaping, so an apostrophe still matches. */
const escaped = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#x27;");

/** One labelled section's markup. Sections don't nest. */
const section = (markup: string, title: string) => {
  const start = markup.indexOf(`aria-label="${title}"`);
  expect(start, title).toBeGreaterThan(-1);
  return markup.slice(start, markup.indexOf("</section>", start));
};

/** Mission order by slug, read from the data and not from the gates. */
const orders = (data: CuratedData) =>
  new Map(data.missions.map((m) => [m.slug, m.order]));

/** The mission a set unlocks at: the later of its own and its area's. */
function unlockOrder(data: CuratedData, setId: string): number {
  const order = orders(data);
  const set = data.collectibles.find((s) => s.id === setId)!;
  const area = data.areas.find((a) => a.slug === set.area);
  return Math.max(
    order.get(set.visible_after_mission)!,
    area ? order.get(area.visible_after_mission)! : 0,
  );
}

beforeEach(() => {
  state.data = real;
  state.current = "ambulance-chaser";
  state.counts = new Map();
  state.checked = new Set();
});

describe("/more/collections", () => {
  it("sends a visitor with no story position to onboarding", async () => {
    state.current = null;
    expect(await thrownDigest(render)).toMatch(/^NEXT_REDIRECT;.*\/onboarding/);
  });

  it("sets no page title of its own, so a set is never named in the tab", () => {
    expect(pageModule).not.toHaveProperty("metadata");
    expect(pageModule).not.toHaveProperty("generateMetadata");
  });

  it("heads the page More, Collections and the sets at 100% over the visible sets", () => {
    const view = collectionsView(real, "ambulance-chaser", new Map());
    // A hand-counted set: a complete one reaches 100% from ticks (ADR 0023).
    const first = view.groups.flatMap((g) => g.rows).find((r) => !r.complete)!;
    state.counts = new Map([[first.id, first.total]]);
    const markup = render();
    expect(markup).toContain(">More<");
    expect(markup).toContain(">Collections<");
    expect(markup).toContain(`1 of ${view.header.visible} sets at 100%`);
  });

  it("lists the groups in the view's order, each with its at-100% count and a row per visible set", () => {
    const view = collectionsView(real, "ambulance-chaser", new Map());
    const markup = render();
    let last = -1;
    for (const group of view.groups) {
      const html = section(markup, group.title);
      expect(markup.indexOf(html)).toBeGreaterThan(last);
      last = markup.indexOf(html);
      if (group.visible > 0) {
        expect(html).toContain(`>0/${group.visible}<`);
      }
      expect(html.match(/role="progressbar"/g) ?? []).toHaveLength(
        group.rows.length,
      );
      for (const row of group.rows) {
        expect(html).toContain(escaped(row.name));
        expect(html).toContain(`0 of ${row.total}`);
      }
    }
  });

  it("gives a group with no visible set no count, only its LockedRow", () => {
    const view = collectionsView(real, "ambulance-chaser", new Map());
    const empty = view.groups.filter((g) => g.visible === 0);
    expect(empty.length, "a group with only hidden sets").toBeGreaterThan(0);
    const markup = render();
    for (const group of empty) {
      const html = section(markup, group.title);
      expect(html).not.toMatch(/\d+\/\d+/);
      expect(html).toContain(`${group.locked?.count} more set`);
      expect(html).not.toContain('role="progressbar"');
    }
  });

  it("leaves the subtitle out while no set is visible, and shows only the LockedRows", () => {
    state.current = real.missions[0].slug;
    const view = collectionsView(real, state.current, new Map());
    expect(view.header.visible).toBe(0);
    const markup = render();
    expect(markup).not.toContain("sets at 100%");
    expect(markup).not.toMatch(/\d+ of \d+ sets/);
    expect(markup).not.toContain('role="progressbar"');
    for (const group of view.groups) {
      expect(markup).toContain(
        `${group.locked?.count} more ${group.locked?.count === 1 ? "set unlocks" : "sets unlock"} after ${escaped(group.locked?.unlockTitle ?? "")}`,
      );
    }
  });

  it("shows a stored count, the group's count and the targets with the visible trophy", () => {
    const view = collectionsView(real, "ambulance-chaser", new Map());
    const row = view.groups
      .flatMap((g) => g.rows)
      .find((r) => r.completionTarget !== null && !r.complete)!;
    expect(row, "a hand-counted set with a 100% target").toBeDefined();
    state.counts = new Map([[row.id, row.completionTarget!]]);
    const markup = render();
    expect(markup).toContain(`${row.completionTarget} of ${row.total}`);
    expect(markup).toContain(`100% at ${row.completionTarget}`);
    const group = view.groups.find((g) => g.rows.some((r) => r.id === row.id))!;
    expect(section(markup, group.title)).toContain(`>1/${group.visible}<`);
  });

  it("names a trophy only once it is visible", () => {
    const early = "gone-fishing";
    const late = real.missions[real.missions.length - 1].slug;
    const trophied = real.collectibles.filter((s) => s.trophy !== undefined);
    expect(trophied.length).toBeGreaterThan(0);
    for (const [mission, shown] of [
      [early, false],
      [late, true],
    ] as const) {
      state.current = mission;
      const markup = render();
      const view = collectionsView(real, mission, new Map());
      const rows = view.groups.flatMap((g) => g.rows);
      for (const set of trophied) {
        const row = rows.find((r) => r.id === set.id);
        if (!row) continue;
        const trophy = real.trophies.find((t) => t.id === set.trophy)!;
        expect(
          markup.includes(escaped(trophy.name)),
          `${mission} ${set.id}`,
        ).toBe(row.trophy !== null);
        if (shown) expect(row.trophy, set.id).not.toBeNull();
      }
    }
  });

  it.each([
    { name: "one", count: 1 },
    { name: "several", count: 2 },
  ])("ends a group with hidden sets in its LockedRow ($name)", ({ count }) => {
    // First mission where some group has exactly `count` hidden sets.
    const mission = real.missions.find((m) =>
      collectionsView(real, m.slug, new Map()).groups.some(
        (g) => g.locked?.count === count,
      ),
    )!;
    expect(mission, `a mission with a group hiding ${count}`).toBeDefined();
    state.current = mission.slug;
    const locked = collectionsView(real, mission.slug, new Map()).groups.find(
      (g) => g.locked?.count === count,
    )!.locked!;
    const label =
      count === 1
        ? `1 more set unlocks after ${escaped(locked.unlockTitle)}`
        : `${count} more sets unlock after ${escaped(locked.unlockTitle)}`;
    expect(render()).toContain(label);
  });

  it("shows no LockedRow once every set is visible", () => {
    state.current = real.missions[real.missions.length - 1].slug;
    expect(render()).not.toMatch(/unlock after/);
  });

  it("posts each stepper the stored count one off, clamped, with the set id", () => {
    // The last mission, so enough hand-counted sets are visible as more sets
    // list all their spots.
    state.current = real.missions[real.missions.length - 1].slug;
    const view = collectionsView(real, state.current, new Map());
    // Hand-counted sets only: a complete set's count is read-only (ADR 0023).
    const rows = view.groups.flatMap((g) => g.rows).filter((r) => !r.complete);
    // One at 0, one at the total, the rest in between.
    state.counts = new Map([
      [rows[0].id, 0],
      [rows[1].id, rows[1].total],
      ...rows.slice(2).map((r): [string, number] => [r.id, 3]),
    ]);
    const root = parse(render());
    const buttons = root.querySelectorAll("button");
    const post = (label: string) => {
      const form = buttons.find(
        (b) => b.getAttribute("aria-label") === label,
      )?.parentNode;
      expect(form, label).toBeTruthy();
      return [
        form?.querySelector('input[name="id"]')?.getAttribute("value"),
        form?.querySelector('input[name="found"]')?.getAttribute("value"),
      ];
    };
    expect(post(`One fewer ${rows[0].name}`)).toEqual([rows[0].id, "0"]);
    expect(post(`One more ${rows[0].name}`)).toEqual([rows[0].id, "1"]);
    expect(post(`One more ${rows[1].name}`)).toEqual([
      rows[1].id,
      String(rows[1].total),
    ]);
    expect(post(`One fewer ${rows[1].name}`)).toEqual([
      rows[1].id,
      String(rows[1].total - 1),
    ]);
    expect(post(`One fewer ${rows[2].name}`)).toEqual([rows[2].id, "2"]);
    expect(post(`One more ${rows[2].name}`)).toEqual([rows[2].id, "4"]);
  });

  it("has sets hidden at the first mission and shown later, so the sweep has something to leak", () => {
    for (const data of [real, fixture]) {
      const first = collectionsView(data, data.missions[0].slug, new Map());
      const hidden = first.groups.reduce(
        (n, g) => n + (g.locked?.count ?? 0),
        0,
      );
      expect(hidden).toBeGreaterThan(0);
    }
  });

  it.each([
    ["real data", real],
    ["fixture", fixture],
  ] as const)(
    "names no hidden set, trophy, area or later mission, at every mission (%s)",
    { timeout: 120_000 },
    (_name, data) => {
      state.data = data;
      const order = orders(data);
      const leaks: string[] = [];
      for (const mission of data.missions) {
        state.current = mission.slug;
        // A stored count for every set (hidden ones too) and an orphan.
        state.counts = new Map([
          ...data.collectibles.map((s, i): [string, number] => [
            s.id,
            (i * 7) % (s.total + 3),
          ]),
          ["orphan-set", 3],
        ]);
        const markup = render();

        const shown = data.collectibles.filter(
          (s) => unlockOrder(data, s.id) <= mission.order,
        );
        const hidden = data.collectibles.filter(
          (s) => unlockOrder(data, s.id) > mission.order,
        );
        const hiddenTrophies = data.trophies.filter(
          (t) => order.get(t.visible_after_mission)! > mission.order,
        );
        const hiddenAreas = data.areas.filter(
          (a) => order.get(a.visible_after_mission)! > mission.order,
        );
        // Each group's LockedRow names one mission: the earliest of its hidden sets.
        const unlockTitles = new Set(
          [...new Set(hidden.map((s) => s.group))].map(
            (group) =>
              data.missions.find(
                (m) =>
                  m.order ===
                  Math.min(
                    ...hidden
                      .filter((s) => s.group === group)
                      .map((s) => unlockOrder(data, s.id)),
                  ),
              )!.title,
          ),
        );
        const shownText = [
          ...shown.map((s) => s.name),
          ...data.trophies
            .filter((t) => !hiddenTrophies.includes(t))
            .map((t) => t.name),
          ...unlockTitles,
        ];
        const banned: [string, string][] = [
          ...hidden.flatMap((s): [string, string][] => [
            ["set name", s.name],
            ["set id", `"${s.id}"`],
            ["set id", s.id.replace(/-/g, " ")],
          ]),
          ...hiddenTrophies.flatMap((t): [string, string][] => [
            ["trophy name", t.name],
            ["trophy id", `"${t.id}"`],
          ]),
          ...hiddenAreas.flatMap((a): [string, string][] => [
            ["area name", a.name],
            ["area id", `"${a.slug}"`],
          ]),
          ...data.missions
            .filter((later) => later.order > mission.order)
            .flatMap((later): [string, string][] => [
              ["mission title", later.title],
              ["mission slug", `"${later.slug}"`],
            ]),
        ];
        for (const [kind, text] of banned) {
          // Hidden text that repeats an allowed name is no leak.
          if (text === "" || shownText.some((s) => s.includes(text))) continue;
          if (markup.includes(escaped(text))) {
            leaks.push(`${mission.slug}: ${kind} ${text}`);
          }
        }
        // One row per set the gates show, and no more.
        expect(
          markup.match(/role="progressbar"/g) ?? [],
          mission.slug,
        ).toHaveLength(shown.length);
      }
      expect(leaks).toEqual([]);
    },
  );
});

describe("/more/collections with a set counted in sections", () => {
  beforeEach(() => {
    state.data = sectionData();
    state.current = "m5";
  });

  it("says sets after a sections set's count and in its labels, and found after a spots set's", () => {
    state.checked = new Set(["sec1-01", "sec1-03", "sp1-01"]);
    const root = parse(render());
    expect(root.text).toContain("1 of 3 sets");
    expect(root.text).not.toContain("1 of 3 found");
    expect(root.text).toContain("1 of 4 found");
    expect(root.querySelector('[aria-label="Set sec1: 1 of 3 sets"]')).not.toBe(
      null,
    );
    expect(root.querySelector('[aria-label="Set sp1: 1 of 4"]')).not.toBe(null);
  });
});

describe("/more/collections with spots (ADR 0023)", () => {
  const spots = spotData();
  beforeEach(() => {
    state.data = spots;
    state.current = "m6";
  });

  it("links a set that lists spots to its page, and a set that lists none to nothing", () => {
    const markup = render();
    expect(markup).toContain('href="/more/collections/sp1"');
    expect(markup).toContain('href="/more/collections/sp2"');
    expect(markup).not.toContain('href="/more/collections/s1"');
    expect(markup.match(/href="\/more\/collections\//g)).toHaveLength(3);
  });

  it("shows a complete set read-only from its ticks, and keeps the stepper on a partial set and a set with no spots", () => {
    state.checked = new Set(["sp1-01", "sp1-02"]);
    state.counts = new Map([["sp1", 4]]);
    const root = parse(render());
    const labels = root
      .querySelectorAll("button")
      .map((b) => b.getAttribute("aria-label"));
    expect(labels).not.toContain("One more Set sp1");
    expect(labels).toContain("One more Set sp2");
    expect(labels).toContain("One more Set s1");
    const bar = root.querySelector('[aria-label="Set sp1: 2 of 4"]');
    expect(bar?.getAttribute("aria-valuenow")).toBe("2");
    expect(root.text).toContain("2 of 4 found");
  });

  it("counts a complete set at 100% only from its ticks, in its group and the header", () => {
    const base = collectionsView(spots, "m6", new Map(), new Set());
    state.counts = new Map([["sp1", 4]]);
    expect(render()).toContain(
      `${base.header.at100} of ${base.header.visible} sets at 100%`,
    );
    state.checked = new Set(["sp1-01", "sp1-02", "sp1-03", "sp1-04"]);
    expect(render()).toContain(
      `${base.header.at100 + 1} of ${base.header.visible} sets at 100%`,
    );
  });

  it("ignores a complete set's stored count: the bar follows the ticks", () => {
    state.counts = new Map([["sp1", 4]]);
    const markup = render();
    expect(markup).toContain('aria-label="Set sp1: 0 of 4"');
    expect(markup).not.toContain("Set sp1: 4 of 4");
  });

  it("names no hidden spot, set or area at any mission, whatever is ticked or stored", () => {
    state.checked = mixedChecked(spots);
    state.counts = new Map(spots.collectibles.map((s) => [s.id, 2]));
    const leaks: string[] = [];
    for (const mission of spots.missions) {
      state.current = mission.slug;
      const markup = render();
      for (const [kind, text] of bannedAt(spots, mission.slug)) {
        if (kind === "spot" && markup.includes(escaped(text))) {
          leaks.push(`${mission.slug}: ${text}`);
        }
      }
      // A spot's text is never on this screen, visible or not.
      for (const set of spots.collectibles) {
        for (const spot of set.spots ?? []) {
          if (markup.includes(escaped(spot.location))) {
            leaks.push(`${mission.slug}: location ${spot.id}`);
          }
        }
      }
    }
    expect(leaks).toEqual([]);
  });
});
