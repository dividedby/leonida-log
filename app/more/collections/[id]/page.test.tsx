import { parse } from "node-html-parser";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setPageView } from "@/lib/collections";
import type { CuratedData } from "@/lib/curated";
import { isAreaVisible } from "@/lib/gates";
import { sectionData } from "@/lib/test-fixtures/curated";
import { bannedAt, mixedChecked } from "@/lib/test-fixtures/hidden";
import { thrownDigest } from "@/lib/test-fixtures/next";

// sectionData: addSpots plus sec1, a sectioned set counted in sections.
const data = sectionData();
const mutated = vi.hoisted(() => ({ data: null as CuratedData | null }));
const state = vi.hoisted(() => ({
  current: null as string | null,
  checked: new Set<string>(),
  counts: new Map<string, number>(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/app/actions", () => ({ setItemChecked: vi.fn() }));
vi.mock("@/app/more/collections/actions", () => ({
  setCollectibleCount: vi.fn(),
}));
vi.mock("@/lib/server/data", () => ({
  getCurated: () => mutated.data ?? data,
  getRepository: () => ({
    getProgress: () => ({ currentMission: state.current }),
    checkedItemIds: () => state.checked,
    collectibleCounts: () => state.counts,
  }),
}));

const pageModule = await import("./page");
const SetPage = pageModule.default;

const render = async (id: string) =>
  renderToStaticMarkup(await SetPage({ params: Promise.resolve({ id }) }));

const escaped = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#x27;");

beforeEach(() => {
  state.current = "m6";
  state.checked = new Set();
  state.counts = new Map();
});

describe("/more/collections/[id]", () => {
  it("sends a visitor with no story position to onboarding", async () => {
    state.current = null;
    expect(await thrownDigest(() => render("sp1"))).toMatch(
      /^NEXT_REDIRECT;.*\/onboarding/,
    );
  });

  it("sets no page title of its own, so a set is never named in the tab", () => {
    expect(pageModule).not.toHaveProperty("metadata");
    expect(pageModule).not.toHaveProperty("generateMetadata");
  });

  it("gives a hidden set, an unknown id and a set with no spots the same 404", async () => {
    state.current = "m4";
    const digests = [];
    for (const id of ["sp3", "no-such-set", "s1", "a", "sp1-01", ""]) {
      digests.push(await thrownDigest(() => render(id)));
    }
    expect(digests.every((d) => /404/.test(d))).toBe(true);
    expect(new Set(digests).size).toBe(1);
  });

  it("heads the page Collections, the set's name and its count, with a back link", async () => {
    state.checked = new Set(["sp1-01", "sp1-04"]);
    const markup = await render("sp1");
    expect(markup).toContain(">Collections<");
    expect(markup).toContain(">Set sp1<");
    expect(markup).toContain(">2 of 4 found<");
    expect(markup).toContain('href="/more/collections"');
    expect(markup).toContain(">Back to collections<");
  });

  it("shows a complete set's count read-only, with no stepper", async () => {
    state.checked = new Set(["sp1-01"]);
    const markup = await render("sp1");
    expect(markup).toContain("1 of 4");
    expect(markup).toContain('role="progressbar"');
    expect(markup).not.toContain('aria-label="One more Set sp1"');
    expect(markup).not.toContain('name="found"');
  });

  it("notes the old count while the stored one is above the ticks, and not once they catch up", async () => {
    state.counts = new Map([["sp1", 3]]);
    state.checked = new Set(["sp1-01"]);
    expect(await render("sp1")).toContain(
      "You had counted 3 before spots were listed.",
    );
    state.checked = new Set(["sp1-01", "sp1-02", "sp1-03"]);
    expect(await render("sp1")).not.toContain("You had counted");
  });

  it("keeps a partial set's stepper, its stored count and a note that more spots are coming", async () => {
    state.current = "m4";
    state.counts = new Map([["sp2", 3]]);
    state.checked = new Set(["sp2-01"]);
    const markup = await render("sp2");
    expect(markup).toContain(">3 of 6<");
    expect(markup).toContain('aria-label="One more Set sp2"');
    expect(markup).toContain(
      "More spots are on the way. Keep the count by hand until the list is complete.",
    );
    expect(markup).not.toContain("You had counted");
  });

  it("lists the visible spots by area under a CategoryHeader with done/total, each a tickable row", async () => {
    state.checked = new Set(["sp1-01", "sp1-04"]);
    const root = parse(await render("sp1"));
    expect(root.querySelectorAll("h2").map((h) => h.text)).toEqual([
      "Region One",
      "Region Two",
      "District One",
    ]);
    const counts = root.querySelectorAll("h2 + span").map((c) => c.text);
    expect(counts).toEqual(["1/2", "0/1", "1/1"]);
    const forms = root
      .querySelectorAll("form")
      .filter((f) => f.querySelector('input[type="checkbox"]'));
    expect(
      forms.map((f) => [
        f.querySelector('input[name="id"]')?.getAttribute("value"),
        f.querySelector('input[name="checked"]')?.getAttribute("value"),
        f.querySelector('input[type="checkbox"]')?.hasAttribute("checked"),
      ]),
    ).toEqual([
      ["sp1-01", "false", true],
      ["sp1-02", "true", false],
      ["sp1-03", "true", false],
      ["sp1-04", "false", true],
    ]);
    // The row is labelled with the location, and has no details link.
    expect(root.text).toContain(
      "Behind the old cannery, beneath a pier crane.",
    );
    expect(root.querySelectorAll('a[aria-label^="Details"]')).toHaveLength(0);
  });

  it("says the set's name and count once, in the hero, and not again under it", async () => {
    state.checked = new Set(["sp1-01"]);
    const complete = await render("sp1");
    expect(complete.match(/>Set sp1</g)).toHaveLength(1);
    expect(complete.match(/>1 of 4 found</g)).toHaveLength(1);
    // The bar stays, read-only.
    expect(complete).toContain('role="progressbar"');

    state.current = "m4";
    state.counts = new Map([["sp2", 3]]);
    const partial = await render("sp2");
    expect(partial.match(/>Set sp2</g)).toHaveLength(1);
    expect(partial.match(/>3 of 6</g)).toHaveLength(1);
    // The stepper and bar stay.
    expect(partial).toContain('aria-label="One more Set sp2"');
    expect(partial).toContain('role="progressbar"');
  });

  describe("a sectioned set", () => {
    it("lists the visible spots under a heading per section, with done/total, and no tag where a section's rows share a region", async () => {
      state.current = "m5";
      state.checked = new Set(["sec1-01", "sec1-05"]);
      const root = parse(await render("sec1"));
      expect(root.querySelectorAll("h2").map((h) => h.text)).toEqual([
        "Harbour Quay Zone",
        "Foghorn Reach",
        "Zephyr Hollow Annex",
      ]);
      expect(root.querySelectorAll("h2 + span").map((c) => c.text)).toEqual([
        "1/2",
        "0/2",
        "1/1",
      ]);
      // Every section's visible rows share one area, so the headings say it.
      expect(root.text).not.toContain("Region One");
      expect(root.text).not.toContain("Region Two");
    });

    it("tags every row of a section whose rows are in different regions", async () => {
      state.current = "m5";
      const clone = structuredClone(data);
      const sec1 = clone.collectibles.find((s) => s.id === "sec1")!;
      sec1.spots![0].area = "r2";
      mutated.data = clone;
      try {
        const root = parse(await render("sec1"));
        expect(root.text).toContain("Region One");
        expect(root.text).toContain("Region Two");
      } finally {
        mutated.data = null;
      }
    });

    it("counts the sets in sections: sets of total on the hero and the bar, a spots set stays found", async () => {
      state.current = "m5";
      state.checked = new Set(["sec1-01", "sec1-03"]);
      const markup = await render("sec1");
      expect(markup).toContain(">1 of 3 sets<");
      expect(markup).not.toContain("1 of 3 found");
      expect(markup).toContain('aria-label="Set sec1: 1 of 3 sets"');
      state.checked = new Set(["sp1-01"]);
      expect(await render("sp1")).toContain(">1 of 4 found<");
    });

    it("never renders a section's label while all its spots are hidden, but shows it once one is visible", async () => {
      state.checked = mixedChecked(data);
      state.current = "m2";
      const early = await render("sec1");
      expect(early).toContain(">Harbour Quay Zone<");
      expect(early).not.toContain("Foghorn Reach");
      expect(early).not.toContain("Zephyr Hollow Annex");
      state.current = "m3";
      const mid = await render("sec1");
      expect(mid).toContain(">Foghorn Reach<");
      expect(mid).not.toContain("Zephyr Hollow Annex");
      state.current = "m5";
      expect(await render("sec1")).toContain(">Zephyr Hollow Annex<");
    });
  });

  it("ends with one LockedRow for the hidden spots, singular for one", async () => {
    state.current = "m3";
    expect(await render("sp1")).toContain(
      "2 more spots unlock after Mission m5",
    );
    state.current = "m5";
    expect(await render("sp1")).toContain(
      "1 more spot unlocks after Mission m6",
    );
    state.current = "m6";
    expect(await render("sp1")).not.toMatch(/unlock/);
  });

  it("names no hidden spot, set or area, at every mission", async () => {
    // A tick on every spot, hidden ones too, and a stored count on every set.
    state.checked = mixedChecked(data);
    state.counts = new Map(data.collectibles.map((s) => [s.id, 2]));
    const leaks: string[] = [];
    for (const { slug } of data.missions) {
      state.current = slug;
      // Set ids are short slugs that class names could contain: names only.
      const banned = bannedAt(data, slug).filter(
        ([kind, text]) =>
          kind === "spot" ||
          kind === "section" ||
          (kind === "set" && text.startsWith("Set ")),
      );
      for (const set of data.collectibles) {
        const view = setPageView(
          data,
          slug,
          state.checked,
          state.counts,
          set.id,
        );
        if (view === null) {
          // Hidden or spot-less: the same 404 as an unknown id.
          expect(await thrownDigest(() => render(set.id)), slug).toMatch(/404/);
          continue;
        }
        const markup = await render(set.id);
        for (const [kind, text] of banned) {
          if (markup.includes(escaped(text))) {
            leaks.push(`${slug}/${set.id}: ${kind} ${text}`);
          }
        }
        for (const area of data.areas) {
          if (isAreaVisible(data, area, slug)) continue;
          if (markup.includes(escaped(area.name))) {
            leaks.push(`${slug}/${set.id}: area ${area.name}`);
          }
        }
      }
    }
    expect(leaks).toEqual([]);
  });

  it("has hidden spots to leak, so the sweep proves something", () => {
    const hidden = (d: CuratedData, mission: string) =>
      bannedAt(d, mission).filter(([kind]) => kind === "spot").length;
    expect(hidden(data, "m1")).toBeGreaterThan(0);
  });
});
