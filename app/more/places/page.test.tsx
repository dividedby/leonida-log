import { parse } from "node-html-parser";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { lockedLabel } from "@/components/LockedRow/lockedLabel";
import type { CuratedData } from "@/lib/curated";
import { loadCurated } from "@/lib/curated-load";
import { placesView } from "@/lib/places";
import { fixtureData } from "@/lib/test-fixtures/curated";
import { bannedAt, visibleTextAt } from "@/lib/test-fixtures/hidden";
import { thrownDigest } from "@/lib/test-fixtures/next";

const real = loadCurated();
const fixture = fixtureData();
const state = vi.hoisted(() => ({
  data: null as unknown as CuratedData,
  current: null as string | null,
  visits: new Set<string>(),
  spoilerMode: "safe" as "safe" | "open",
}));

vi.mock("server-only", () => ({}));
vi.mock("./actions", () => ({ setPoiFound: vi.fn() }));
vi.mock("@/lib/server/data", () => ({
  getCurated: () => state.data,
  getRepository: () => ({
    getProgress: () => ({
      currentMission: state.current,
      spoilerMode: state.spoilerMode,
    }),
    poiVisits: () => state.visits,
  }),
}));

const { default: Places } = await import("./page");
const pageModule = await import("./page");

const render = () => renderToStaticMarkup(Places());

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

/** A mission where the real data shows POIs of every discovery kind and hides some. */
const MID = real.missions[Math.floor(real.missions.length / 2)].slug;
const LAST = real.missions[real.missions.length - 1].slug;

beforeEach(() => {
  state.data = real;
  state.current = MID;
  state.visits = new Set();
  state.spoilerMode = "safe";
});

describe("/more/places", () => {
  it("sends a visitor with no story position to onboarding", async () => {
    state.current = null;
    expect(await thrownDigest(render)).toMatch(/^NEXT_REDIRECT;.*\/onboarding/);
  });

  it("sets no page title of its own, so a POI is never named in the tab", () => {
    expect(pageModule).not.toHaveProperty("metadata");
    expect(pageModule).not.toHaveProperty("generateMetadata");
  });

  it("heads the page More, Places and N of M found over the visible discovery POIs", () => {
    const view = placesView(real, MID, new Set());
    expect(view.header.visible).toBeGreaterThan(0);
    const first = view.sections
      .flatMap((s) => s.rows)
      .find((r) => r.found !== undefined)!;
    state.visits = new Set([first.id]);
    const markup = render();
    expect(markup).toContain(">More<");
    expect(markup).toContain(">Places<");
    expect(markup).toContain(`1 of ${view.header.visible} found`);
  });

  it("leaves the subtitle out while no discovery POI is visible", () => {
    for (const data of [real, fixture]) {
      const mission = data.missions.find(
        (m) => placesView(data, m.slug, new Set()).header.visible === 0,
      );
      if (mission === undefined) continue;
      state.data = data;
      state.current = mission.slug;
      expect(render()).not.toMatch(/\d+ of \d+ found/);
    }
    // The real data starts with none visible, so the case is exercised.
    expect(
      placesView(real, real.missions[0].slug, new Set()).header.visible,
    ).toBe(0);
  });

  it("lists the sections in the view's order, each with its count and a row per visible POI", () => {
    const view = placesView(real, MID, new Set());
    const markup = render();
    let last = -1;
    for (const s of view.sections) {
      const html = section(markup, s.title);
      expect(markup.indexOf(html)).toBeGreaterThan(last);
      last = markup.indexOf(html);
      if (s.visible > 0) {
        expect(html).toContain(
          s.found === undefined ? `>${s.visible}<` : `>0/${s.visible}<`,
        );
      } else {
        expect(html).not.toMatch(/>\d+(\/\d+)?</);
      }
      for (const row of s.rows) {
        if (row.spoilered) continue;
        expect(html, row.id).toContain(escaped(row.name));
      }
    }
  });

  it("makes a discovery POI a checkbox row and a service POI a plain row", () => {
    const view = placesView(real, MID, new Set());
    const markup = render();
    for (const s of view.sections) {
      const boxes = section(markup, s.title).match(/type="checkbox"/g) ?? [];
      expect(boxes, s.title).toHaveLength(
        s.found === undefined ? 0 : s.rows.length,
      );
    }
    // A service row carries its detail line.
    const shop = view.sections
      .find((s) => s.kind === "shop")!
      .rows.find((r) => r.detail !== undefined)!;
    expect(section(markup, "Shops")).toContain(escaped(shop.detail!));
  });

  it("shows a discovery row's description under its name", () => {
    const view = placesView(real, LAST, new Set());
    const row = view.sections
      .filter((s) => s.kind === "landmark" || s.kind === "viewpoint")
      .flatMap((s) => s.rows)
      .find((r) => r.description !== undefined)!;
    expect(row, "a landmark or viewpoint with a description").toBeDefined();
    state.current = LAST;
    expect(render()).toContain(escaped(row.description!));
  });

  it("posts a discovery row's id and the target found state", () => {
    const view = placesView(real, MID, new Set());
    const rows = view.sections
      .flatMap((s) => s.rows)
      .filter((r) => r.found !== undefined);
    state.visits = new Set([rows[0].id]);
    const forms = parse(render()).querySelectorAll("form");
    const post = (id: string) => {
      const form = forms.find(
        (f) =>
          f.querySelector('input[name="id"]')?.getAttribute("value") === id,
      );
      expect(form, id).toBeTruthy();
      return form
        ?.querySelector('input[name="checked"]')
        ?.getAttribute("value");
    };
    expect(post(rows[0].id)).toBe("false");
    expect(post(rows[1].id)).toBe("true");
  });

  it("ends a section with hidden POIs in its LockedRow, naming the earliest unlock", () => {
    const view = placesView(real, MID, new Set());
    const locked = view.sections.filter((s) => s.locked !== null);
    expect(locked.length, "a section with hidden POIs").toBeGreaterThan(0);
    const markup = render();
    for (const s of locked) {
      expect(section(markup, s.title)).toContain(
        escaped(lockedLabel(s.locked!.count, s.locked!.unlockTitle)),
      );
    }
  });

  it("shows no LockedRow once every POI is visible", () => {
    state.current = LAST;
    expect(
      placesView(real, LAST, new Set()).sections.every(
        (s) => s.locked === null,
      ),
    ).toBe(true);
    expect(render()).not.toMatch(/unlock after/);
  });

  it("gives a section with no visible POI no count, only its LockedRow", () => {
    state.current = real.missions[0].slug;
    const view = placesView(real, state.current, new Set());
    const empty = view.sections.filter((s) => s.rows.length === 0);
    expect(empty.length, "a section with only hidden POIs").toBeGreaterThan(0);
    const markup = render();
    for (const s of empty) {
      const html = section(markup, s.title);
      expect(html).not.toMatch(/>\d+(\/\d+)?</);
      expect(html).toContain(
        escaped(lockedLabel(s.locked!.count, s.locked!.unlockTitle)),
      );
    }
  });
});

describe("/more/places spoiler", () => {
  /** The fixture at m7: the easter egg ee1 is the one egg, visible, with a description. */
  const atEgg = () => {
    state.data = fixture;
    state.current = "m7";
    state.visits = new Set();
  };

  it("hides an unfound egg's name behind a closed bar and names its checkbox Easter egg", () => {
    atEgg();
    const root = parse(render());
    const form = root
      .querySelectorAll("form")
      .find((f) => f.querySelector("details"));
    expect(form).toBeTruthy();
    expect(form?.querySelector("details")?.hasAttribute("open")).toBe(false);
    expect(form?.querySelector("summary")?.text).toContain("Easter egg");
    expect(form?.querySelector("summary")?.text).not.toContain("Place ee1");
    expect(
      form?.querySelector('input[type="checkbox"]')?.getAttribute("aria-label"),
    ).toBe("Easter egg");
    // The reveal holds the name and description; the area tag stays outside the bar.
    expect(form?.querySelector("details")?.text).toContain("Place ee1");
    expect(form?.querySelector("details")?.text).toContain(
      "A hidden tune plays here.",
    );
    const bar = form?.querySelector("details");
    expect(form?.text).toContain("Region Two");
    expect(bar?.text).not.toContain("Region Two");
  });

  it("shows a found egg's name with no bar", () => {
    atEgg();
    state.visits = new Set(["ee1"]);
    const markup = render();
    expect(markup).not.toContain("<details");
    expect(markup).toContain("Place ee1");
    expect(markup).toContain("A hidden tune plays here.");
    expect(markup).not.toContain('aria-label="Easter egg"');
  });

  it("shows no bar in open mode", () => {
    atEgg();
    state.spoilerMode = "open";
    expect(render()).not.toContain("<details");
  });

  it("gives only easter eggs a bar, never a landmark or viewpoint", () => {
    state.data = fixture;
    state.current = "m7";
    const markup = render();
    expect(markup.match(/<details/g)).toHaveLength(1);
    expect(section(markup, "Landmarks")).not.toContain("<details");
    expect(section(markup, "Viewpoints")).not.toContain("<details");
  });
});

describe("/more/places leak sweep", () => {
  it("has POIs hidden at the first mission and shown later, so the sweep has something to leak", () => {
    for (const data of [real, fixture]) {
      const first = placesView(data, data.missions[0].slug, new Set());
      expect(
        first.sections.reduce((n, s) => n + (s.locked?.count ?? 0), 0),
      ).toBeGreaterThan(0);
    }
    // The fixture's egg is hidden until m7 and carries a description.
    const egg = fixture.pois.find((p) => p.id === "ee1")!;
    expect(egg.description).toBeDefined();
    expect(
      placesView(fixture, "m6", new Set()).sections.some(
        (s) => s.kind === "easter-egg",
      ),
    ).toBe(true); // only as a LockedRow
    expect(
      placesView(fixture, "m6", new Set()).sections.find(
        (s) => s.kind === "easter-egg",
      )!.rows,
    ).toHaveLength(0);
  });

  it("fails on a leak: the egg's name is banned at m6 and is what m7 renders", () => {
    expect(bannedAt(fixture, "m6")).toContainEqual(["poi", "Place ee1"]);
    state.data = fixture;
    state.current = "m7";
    expect(render()).toContain("Place ee1");
    state.current = "m6";
    expect(render()).not.toContain("Place ee1");
  });

  it.each([
    ["real data", real],
    ["fixture", fixture],
  ] as const)(
    "names no hidden POI, area or later mission, at every mission (%s)",
    { timeout: 120_000 },
    (_name, data) => {
      state.data = data;
      const leaks: string[] = [];
      // Each mission twice: found marks every POI, hidden and service ones
      // too, and an orphan, so each egg shows by name; unfound marks none, so
      // each egg shows its spoiler bar.
      const visitStates = {
        found: new Set([...data.pois.map((p) => p.id), "orphan-poi"]),
        unfound: new Set<string>(),
      };
      for (const mission of data.missions) {
        state.current = mission.slug;
        for (const [visited, visits] of Object.entries(visitStates)) {
          state.visits = visits;
          const markup = render();
          const view = placesView(data, mission.slug, state.visits);

          // One checkbox per visible discovery POI, and a row for every other visible POI.
          expect(
            markup.match(/type="checkbox"/g) ?? [],
            `${mission.slug} (${visited})`,
          ).toHaveLength(view.header.visible);
          expect(view.header.found, `${mission.slug} (${visited})`).toBe(
            visited === "found" ? view.header.visible : 0,
          );

          const shownText = [
            ...visibleTextAt(data, mission.slug),
            ...view.sections.flatMap((s) => [
              s.title,
              ...(s.locked ? [s.locked.unlockTitle] : []),
              ...s.rows.flatMap((r) => [
                r.id,
                r.name,
                r.description ?? "",
                r.detail ?? "",
                r.area?.name ?? "",
              ]),
            ]),
          ]
            .filter((t) => t !== "")
            .join("\n");
          for (const [kind, text] of bannedAt(data, mission.slug)) {
            // Hidden text that repeats an allowed name is no leak.
            if (text === "" || shownText.includes(text)) continue;
            if (markup.includes(escaped(text))) {
              leaks.push(`${mission.slug} (${visited}): ${kind} ${text}`);
            }
          }
        }
      }
      expect(leaks).toEqual([]);
    },
  );
});
