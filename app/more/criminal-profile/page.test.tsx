import { parse } from "node-html-parser";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CuratedData } from "@/lib/curated";
import { loadCurated } from "@/lib/curated-load";
import { profileView } from "@/lib/criminal-profile";
import { fixtureData } from "@/lib/test-fixtures/curated";
import { bannedAt, visibleTextAt } from "@/lib/test-fixtures/hidden";
import { thrownDigest } from "@/lib/test-fixtures/next";

const real = loadCurated();
const fixture = fixtureData();
const state = vi.hoisted(() => ({
  data: null as unknown as CuratedData,
  current: null as string | null,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/data", () => ({
  getCurated: () => state.data,
  getRepository: () => ({
    getProgress: () => ({ currentMission: state.current }),
  }),
}));

const { default: CriminalProfile } = await import("./page");
const pageModule = await import("./page");

const render = () => renderToStaticMarkup(CriminalProfile());

const escaped = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#x27;");

beforeEach(() => {
  state.data = real;
  state.current = "coming-home";
});

describe("/more/criminal-profile", () => {
  it("sends a visitor with no story position to onboarding", async () => {
    state.current = null;
    expect(await thrownDigest(render)).toMatch(/^NEXT_REDIRECT;.*\/onboarding/);
  });

  it("sends a visitor back to More before Coming Home, when there is nothing to show", async () => {
    const at = real.missions.find((m) => m.slug === "coming-home")!.order;
    for (const m of real.missions.filter((m) => m.order < at)) {
      state.current = m.slug;
      expect(await thrownDigest(render), m.slug).toMatch(
        /^NEXT_REDIRECT;[^;]*;\/more;/,
      );
    }
    state.current = "coming-home";
    expect(render()).toContain("Professional");
  });

  it("sets no page title of its own", () => {
    expect(pageModule).not.toHaveProperty("metadata");
    expect(pageModule).not.toHaveProperty("generateMetadata");
  });

  it("heads the page More, Criminal profile and Jason and Lucia each have one", () => {
    const root = parse(render());
    expect(root.querySelector("h1")?.text).toBe("Criminal profile");
    expect(root.querySelectorAll("header p").map((p) => p.text)).toEqual([
      "More",
      "Jason and Lucia each have one",
    ]);
  });

  it("has the five-tab bar with More current", () => {
    const nav = /<nav .*?<\/nav>/.exec(render())?.[0] ?? "";
    expect(nav.match(/<a /g)).toHaveLength(5);
    expect(nav).toMatch(
      /aria-current="page"[^>]*>(<svg.*?<\/svg>)?<span[^>]*>More</,
    );
  });

  it("explains in a muted note that each character has their own profile", () => {
    expect(render()).toContain(
      "Your actions move each character&#x27;s profile on their own. Check it in the pause menu.",
    );
  });

  it("lists the five tiers in order, each with N of 5, its moves and its effects", () => {
    const view = profileView(real, "coming-home")!;
    expect(view.tiers).toHaveLength(5);
    const items = parse(render()).querySelectorAll("ol > li");
    expect(items).toHaveLength(5);
    view.tiers.forEach((tier, i) => {
      const li = items[i];
      expect(li.querySelector("h2")?.text, tier.tier).toContain(tier.tier);
      expect(li.querySelector("h2")?.text).toContain(`${tier.number} of 5`);
      expect(li.text).toContain(tier.moves);
      expect(li.text).toContain(tier.effects);
    });
  });

  it("gives every tier a decorative icon that a screen reader skips", () => {
    const items = parse(render()).querySelectorAll("ol > li");
    for (const li of items) {
      const icon = li.querySelector('[aria-hidden="true"]');
      expect(icon?.text).toBe("\u{1F608}");
    }
  });

  it("never covers an ending", () => {
    expect(render()).not.toMatch(/ending/i);
  });
});

describe("/more/criminal-profile leak sweep", () => {
  const sweep = (data: CuratedData) => {
    const leaks: string[] = [];
    for (const mission of data.missions) {
      state.data = data;
      state.current = mission.slug;
      const view = profileView(data, mission.slug);
      if (view === null) continue;
      const markup = render();
      const shownText = [
        ...visibleTextAt(data, mission.slug),
        ...view.tiers.flatMap((t) => [t.tier, t.moves, t.effects]),
      ].join("\n");
      for (const [kind, text] of bannedAt(data, mission.slug)) {
        if (text === "" || shownText.includes(text)) continue;
        if (markup.includes(escaped(text))) {
          leaks.push(`${mission.slug}: ${kind} ${text}`);
        }
      }
      // A page names no mission at all.
      for (const m of data.missions) {
        if (markup.includes(escaped(m.title)) && !shownText.includes(m.title)) {
          leaks.push(`${mission.slug}: mission ${m.title}`);
        }
      }
      expect(markup.match(/\d of 5/g)?.length ?? 0, mission.slug).toBe(
        view.tiers.length,
      );
    }
    return leaks;
  };

  it("trips on a leak: the first mission bans text the last mission's page shows", () => {
    const first = fixture.missions[0].slug;
    state.data = fixture;
    state.current = "m7";
    const markup = render();
    const banned = bannedAt(fixture, first).filter(
      ([, text]) => text !== "" && markup.includes(escaped(text)),
    );
    expect(banned.length).toBeGreaterThan(0);
  });

  it("shows a tier from its own mission and not before, on the fixture", () => {
    state.data = fixture;
    for (const [m, count] of [
      ["m1", 2],
      ["m3", 4],
      ["m6", 4],
      ["m7", 5],
    ] as const) {
      state.current = m;
      expect(render().match(/\d of 5/g), m).toHaveLength(count);
    }
    state.current = "m6";
    expect(render()).not.toContain("What moves you to Irredeemable.");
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
