import { parse } from "node-html-parser";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { lockedLabel } from "@/components/LockedRow/lockedLabel";
import type { CuratedData } from "@/lib/curated";
import { loadCurated } from "@/lib/curated-load";
import { isTickable } from "@/lib/gates";
import { romanceView } from "@/lib/romance";
import { fixtureData } from "@/lib/test-fixtures/curated";
import {
  bannedAt,
  guidanceVisibleTextAt,
  stakesShownAt,
  visibleTextAt,
} from "@/lib/test-fixtures/hidden";
import { thrownDigest } from "@/lib/test-fixtures/next";

const real = loadCurated();
const fixture = fixtureData();
const state = vi.hoisted(() => ({
  data: null as unknown as CuratedData,
  current: null as string | null,
  checked: new Set<string>(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/app/actions", () => ({ setItemChecked: vi.fn() }));
vi.mock("@/lib/server/data", () => ({
  getCurated: () => state.data,
  getRepository: () => ({
    getProgress: () => ({
      currentMission: state.current,
      spoilerMode: "safe",
    }),
    checkedItemIds: () => state.checked,
  }),
}));

const { default: Romance } = await import("./page");
const pageModule = await import("./page");

const render = () => renderToStaticMarkup(Romance());

/** What React writes for text: the same escaping, so an apostrophe still matches. */
const escaped = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#x27;");

const missionAt = (data: CuratedData, slug: string) =>
  data.missions.find((m) => m.slug === slug)!;

beforeEach(() => {
  state.data = real;
  state.current = "ocean-beach";
  state.checked = new Set();
});

describe("/more/romance", () => {
  it("sends a visitor with no story position to onboarding", async () => {
    state.current = null;
    expect(await thrownDigest(render)).toMatch(/^NEXT_REDIRECT;.*\/onboarding/);
  });

  it("sends a visitor back to More before Coming Home, when there is nothing to show", async () => {
    const at = missionAt(real, "coming-home").order;
    for (const m of real.missions.filter((m) => m.order < at)) {
      state.current = m.slug;
      expect(await thrownDigest(render), m.slug).toMatch(
        /^NEXT_REDIRECT;[^;]*;\/more;/,
      );
    }
    state.current = "coming-home";
    expect(render()).toContain("Four levels");
  });

  it("sets no page title of its own", () => {
    expect(pageModule).not.toHaveProperty("metadata");
    expect(pageModule).not.toHaveProperty("generateMetadata");
  });

  it("heads the page More, Romance and Jason and Lucia", () => {
    const root = parse(render());
    expect(root.querySelector("h1")?.text).toBe("Romance");
    const smalls = root.querySelectorAll("header p").map((p) => p.text);
    expect(smalls).toEqual(["More", "Jason and Lucia"]);
  });

  it("has the five-tab bar with More current", () => {
    const nav = /<nav .*?<\/nav>/.exec(render())?.[0] ?? "";
    expect(nav.match(/<a /g)).toHaveLength(5);
    expect(nav).toMatch(
      /aria-current="page"[^>]*>(<svg.*?<\/svg>)?<span[^>]*>More</,
    );
  });

  it("shows the four levels, level 2 by number only, and says where to check", () => {
    const markup = render();
    expect(markup).toContain(">Four levels<");
    const items = parse(markup)
      .querySelectorAll("ol li")
      .map((li) => li.text);
    expect(items).toEqual([
      "1Running on Empty",
      "2Level 2",
      "3Crazy in Love",
      "4Hot Together",
    ]);
    expect(markup).toContain("Check yours in the Jason &amp; Lucia menu.");
    expect(markup).not.toMatch(/Partners In Crime|Not So Hot/i);
  });

  it("marks no level as the player's", () => {
    expect(render()).not.toMatch(/aria-current="(true|step)"|aria-selected/);
  });

  it("lists what raises and lowers it, in two lists", () => {
    const view = romanceView(real, "ocean-beach", new Set())!;
    const root = parse(render());
    const lists = root.querySelectorAll("main ul");
    expect(lists).toHaveLength(2);
    expect(lists[0].querySelectorAll("li").map((li) => li.text)).toEqual(
      view.raises.map((t) => t),
    );
    expect(lists[1].querySelectorAll("li").map((li) => li.text)).toEqual(
      view.lowers.map((t) => t),
    );
    const markup = render();
    expect(markup).toContain(">Raises it<");
    expect(markup).toContain(">Lowers it<");
    expect(markup.indexOf(">Raises it<")).toBeLessThan(
      markup.indexOf(">Lowers it<"),
    );
  });

  it("puts the levels first, then the rows, then what raises and lowers it", () => {
    const markup = render();
    const at = (text: string) => markup.indexOf(text);
    expect(at(">Four levels<")).toBeLessThan(at(">Relationship rows<"));
    expect(at(">Relationship rows<")).toBeLessThan(at(">Raises it<"));
  });

  it("puts the stakes block above everything while it shows", () => {
    const markup = render();
    expect(markup.indexOf("Before Sunset")).toBeGreaterThan(-1);
    expect(markup.indexOf("Before Sunset")).toBeLessThan(
      markup.indexOf(">Four levels<"),
    );
    expect(markup).toContain(">Reach level 3 first<");
    expect(markup).toContain("Right after Sunset, Jason and Lucia talk");
  });

  it("lists the relationship rows with their counts, each posting its id and the target state", () => {
    state.current = "coming-home";
    const view = romanceView(real, "coming-home", new Set())!;
    state.checked = new Set([view.rows!.rows[0].id, "orphan-id"]);
    const root = parse(render());
    expect(
      root.querySelector('section[aria-label="Relationship rows"]'),
    ).not.toBeNull();
    expect(root.text).toContain(`1/${view.rows!.total}`);
    const forms = root.querySelectorAll("form");
    expect(forms).toHaveLength(view.rows!.rows.length);
    const post = (id: string) =>
      forms
        .find(
          (f) =>
            f.querySelector('input[name="id"]')?.getAttribute("value") === id,
        )
        ?.querySelector('input[name="checked"]')
        ?.getAttribute("value");
    expect(post(view.rows!.rows[0].id)).toBe("false");
    expect(post(view.rows!.rows[1].id)).toBe("true");
    for (const row of view.rows!.rows) {
      expect(root.querySelector(`a[href="${row.href}"]`)).not.toBeNull();
    }
  });

  it("ends the rows with a LockedRow naming the earliest unlock, and drops it once everything shows", () => {
    state.current = "coming-home";
    const view = romanceView(real, "coming-home", new Set())!;
    expect(view.locked).not.toBeNull();
    expect(render()).toContain(
      escaped(lockedLabel(view.locked!.count, view.locked!.unlockTitle)),
    );
    state.current = real.missions[real.missions.length - 1].slug;
    expect(romanceView(real, state.current, new Set())!.locked).toBeNull();
    expect(render()).not.toMatch(/unlock after/);
  });

  it("shows the stakes from Ocean Beach until Sunset and no other time, on the real data", () => {
    const from = missionAt(real, "ocean-beach").order;
    const until = missionAt(real, "sunset").order;
    const seen: string[] = [];
    for (const m of real.missions.filter(
      (m) => m.order >= missionAt(real, "coming-home").order,
    )) {
      state.current = m.slug;
      const shown = render().includes(">Reach level 3 first<");
      expect(shown, m.slug).toBe(m.order >= from && m.order < until);
      if (shown) seen.push(m.slug);
    }
    expect(seen.length).toBeGreaterThan(0);
  });
});

describe("/more/romance on the fixture", () => {
  beforeEach(() => {
    state.data = fixture;
    state.current = "m1";
  });

  it("shows the stakes and the badge from m5 until m7", () => {
    for (const [m, shown] of [
      ["m4", false],
      ["m5", true],
      ["m6", true],
      ["m7", false],
    ] as const) {
      state.current = m;
      const markup = render();
      expect(markup.includes("Reach level 3 first"), m).toBe(shown);
      expect(markup.includes("Before Mission m7"), m).toBe(shown);
    }
  });

  it("names the next mission only in the stakes' badge, never before m5", () => {
    state.current = "m4";
    expect(render()).not.toContain("Mission m7");
  });

  it("shows no relationship rows section and no LockedRow when nothing is flagged", () => {
    // m1 holds item a; with every flag gone the section and the lock both vanish.
    const raw = structuredClone(fixture);
    for (const i of raw.items) delete i.romance;
    for (const o of raw.optionalMissions) delete o.romance;
    state.data = raw;
    const markup = render();
    expect(markup).not.toContain("Relationship rows");
    expect(markup).not.toMatch(/unlock after/);
  });
});

/**
 * The page's fixed strings, by hand. The rest of what a page may carry comes
 * from the raw data alone (`visibleTextAt`, `guidanceVisibleTextAt`), never
 * from `romanceView`.
 */
const FIXED = [
  "Romance",
  "Jason and Lucia",
  "Four levels",
  "Check yours in the Jason & Lucia menu.",
  "Reach level 3 first",
  "Relationship rows",
  "Raises it",
  "Lowers it",
];

/** The one mission title the LockedRow may name: where the earliest still-hidden flagged row unlocks. */
const unlockTitleAt = (data: CuratedData, mission: string) => {
  const at = missionAt(data, mission).order;
  const unlocks = [
    ...data.items
      .filter((i) => i.romance)
      .map((i) => missionAt(data, i.visible_after_mission)),
    ...data.optionalMissions
      .filter((o) => o.romance)
      .map((o) => missionAt(data, o.opensAnchor)),
  ].filter((m) => m.order > at);
  return unlocks.sort((a, b) => a.order - b.order)[0]?.title;
};

/**
 * Every leak in `markup` (a page rendered at some mission) judged against the
 * bans and the allowed text of `at`. Rendered at `at` itself it is the sweep;
 * rendered later and judged at an earlier mission it is the canary.
 */
function leaksIn(data: CuratedData, markup: string, at: string): string[] {
  const leaks: string[] = [];
  const stakes = stakesShownAt(data, at);
  const gateTitle = missionAt(data, data.romance.stakes.before_gate).title;
  const unlock = unlockTitleAt(data, at);
  const allowed = [
    ...visibleTextAt(data, at),
    ...guidanceVisibleTextAt(data, at),
    ...FIXED,
    ...(stakes ? [`Before ${gateTitle}`] : []),
    ...(unlock ? [unlock] : []),
  ]
    .filter((t) => t !== "")
    .join("\n");

  for (const [kind, text] of bannedAt(data, at)) {
    if (text === "" || allowed.includes(text)) continue;
    if (markup.includes(escaped(text))) leaks.push(`${at}: ${kind} ${text}`);
  }

  // Hidden items and optional missions are never linked.
  for (const [, id] of markup.matchAll(/\/checklist\/item\/([^"]+)"/g)) {
    if (!isTickable(data, id, at)) leaks.push(`${at}: hidden row link ${id}`);
  }

  // No later main mission is named except the unlock mission and, while the
  // stakes show, the stakes' own before_gate (ADR 0002, ADR 0019).
  const atOrder = missionAt(data, at).order;
  for (const later of data.missions.filter((m) => m.order > atOrder)) {
    if (later.title === unlock) continue;
    if (stakes && later.title === gateTitle) continue;
    if (allowed.includes(later.title)) continue;
    if (markup.includes(escaped(later.title))) {
      leaks.push(`${at}: later mission ${later.title}`);
    }
  }
  return leaks;
}

describe("/more/romance leak sweep", () => {
  const sweep = (data: CuratedData) => {
    const leaks: string[] = [];
    state.data = data;
    state.checked = new Set([
      ...data.items.map((i) => i.id),
      ...data.optionalMissions.map((o) => o.slug),
      "orphan-id",
    ]);
    for (const mission of data.missions) {
      state.current = mission.slug;
      // The levels show from their own mission; before it the page redirects.
      const hasLevels = data.romance.levels.some(
        (l) => missionAt(data, l.visible_after_mission).order <= mission.order,
      );
      if (!hasLevels) continue;
      const markup = render();
      leaks.push(...leaksIn(data, markup, mission.slug));
      // The stakes block is there exactly when the raw dates say so.
      expect(markup.includes(">Reach level 3 first<"), mission.slug).toBe(
        stakesShownAt(data, mission.slug),
      );
    }
    return leaks;
  };

  it("trips on a leak: a later mission's page judged against an earlier mission's bans and allowed text", () => {
    state.checked = new Set();
    for (const [data, early, late] of [
      [
        real,
        real.missions[0].slug,
        real.missions[real.missions.length - 1].slug,
      ],
      [fixture, "m1", "m8"],
      [fixture, "m4", "m5"],
    ] as const) {
      state.data = data;
      state.current = late;
      const markup = render();
      expect(
        leaksIn(data, markup, early).length,
        `${early} vs ${late}`,
      ).toBeGreaterThan(0);
      // Judged at its own mission, the same page is clean.
      expect(leaksIn(data, markup, late), late).toEqual([]);
    }
  });

  it.each([
    ["real data", real],
    ["fixture", fixture],
  ] as const)(
    "names nothing hidden, at every mission (%s)",
    { timeout: 120_000 },
    (_name, data) => {
      expect(sweep(data)).toEqual([]);
    },
  );
});
