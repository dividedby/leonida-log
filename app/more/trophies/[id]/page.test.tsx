import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadCurated } from "@/lib/curated-load";
import { isAreaVisible, isTrophyVisible, nextGate } from "@/lib/gates";
import { trophyDetail } from "@/lib/trophies";

const state = vi.hoisted(() => ({
  current: null as string | null,
  checked: new Set<string>(),
}));
const real = loadCurated();

vi.mock("server-only", () => ({}));
vi.mock("@/app/actions", () => ({ setItemChecked: vi.fn() }));
vi.mock("@/lib/server/data", () => ({
  getCurated: () => real,
  getRepository: () => ({
    getProgress: () => ({
      currentMission: state.current,
      spoilerMode: "safe",
    }),
    checkedItemIds: () => state.checked,
  }),
}));

const { default: TrophyDetail } = await import("./page");

const render = async (id: string) =>
  renderToStaticMarkup(await TrophyDetail({ params: Promise.resolve({ id }) }));

/** What React writes for text: the same escaping, so an apostrophe still matches. */
const escaped = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#x27;");

async function thrownDigest(run: () => unknown): Promise<string> {
  try {
    await run();
  } catch (error) {
    return String((error as { digest?: string }).digest);
  }
  throw new Error("did not throw");
}

/** The first mission and trophy where `want` holds, over the real data. */
function find(
  want: (d: NonNullable<ReturnType<typeof trophyDetail>>) => boolean,
) {
  for (const mission of real.missions) {
    for (const trophy of real.trophies) {
      const detail = trophyDetail(real, mission.slug, new Set(), trophy.id);
      if (detail && want(detail)) return { mission: mission.slug, detail };
    }
  }
  throw new Error("no such trophy in the real data");
}

beforeEach(() => {
  state.current = "ambulance-chaser";
  state.checked = new Set();
});

describe("/more/trophies/[id]", () => {
  it("sends a visitor with no story position to onboarding", async () => {
    state.current = null;
    expect(await thrownDigest(() => render("anything"))).toMatch(
      /^NEXT_REDIRECT;.*\/onboarding/,
    );
  });

  it.each(["no-such-trophy", "", "../checklist"])(
    "gives an unknown id (%j) the generic 404",
    async (id) => {
      expect(await thrownDigest(() => render(id))).toMatch(/404/);
    },
  );

  it("gives a hidden trophy's id the generic 404", async () => {
    const hidden = real.trophies.find(
      (t) => !isTrophyVisible(real, t, "ambulance-chaser"),
    );
    expect(hidden).toBeDefined();
    expect(await thrownDigest(() => render(hidden?.id ?? ""))).toMatch(/404/);
  });

  it("gives an item's id the 404 too", async () => {
    expect(await thrownDigest(() => render(real.items[0].id))).toMatch(/404/);
  });

  it("shows the header, back link, requirement, its linked rows and its LockedRow", async () => {
    const { mission, detail } = find(
      (d) => d.groups.length > 0 && d.lockedLinks !== null,
    );
    state.current = mission;
    const markup = await render(detail.id);
    const done = detail.linked?.done ?? 0;
    const total = detail.linked?.total ?? 0;
    expect(markup).toContain(">Trophies<");
    expect(markup).toContain(escaped(detail.name));
    expect(markup).toContain(
      `${detail.grade} · ${done} of ${total} linked done`,
    );
    expect(markup).toContain('href="/more/trophies"');
    expect(markup).toContain("Back to trophies");
    expect(markup).toContain(escaped(detail.requirement));
    for (const group of detail.groups) {
      expect(markup).toContain(escaped(group.title));
      for (const row of group.rows)
        expect(markup).toContain(escaped(row.title));
    }
    const locked = detail.lockedLinks;
    expect(markup).toContain(
      `${locked?.count} more ${locked?.count === 1 ? "counts" : "count"} toward it after ${escaped(locked?.unlockTitle ?? "")}`,
    );
  });

  it("ticks the trophy itself as well as each linked row", async () => {
    const { mission, detail } = find((d) => d.groups.length > 0);
    state.current = mission;
    state.checked = new Set([detail.id]);
    const markup = await render(detail.id);
    const rows = detail.groups.flatMap((g) => g.rows).length;
    expect(markup.match(/type="checkbox"/g)).toHaveLength(rows + 1);
    expect(markup).toMatch(/type="checkbox"[^>]*checked=""/);
  });

  it("heads a trophy with no visible link with the grade alone, and shows no group", async () => {
    const { mission, detail } = find((d) => d.linked === null);
    state.current = mission;
    const markup = await render(detail.id);
    expect(markup).toContain(`>${detail.grade}<`);
    expect(markup).not.toContain("linked done");
    expect(markup).toContain(escaped(detail.requirement));
  });

  it("links its sources out in a new tab", async () => {
    const { mission, detail } = find((d) => d.sources.length > 0);
    state.current = mission;
    const markup = await render(detail.id);
    expect(markup).toContain(`href="${detail.sources[0].url}"`);
    expect(markup).toMatch(/target="_blank"[^>]*rel="noopener noreferrer"/);
  });

  it(
    "for every trophy at every mission is the 404 or names nothing hidden or later, on the real data",
    { timeout: 300_000 },
    async () => {
      const leaks: string[] = [];
      let pages = 0;
      for (const mission of real.missions) {
        state.current = mission.slug;
        const gate = nextGate(real, mission.slug);
        const shownTrophies = real.trophies.filter((t) =>
          isTrophyVisible(real, t, mission.slug),
        );
        const shownText = shownTrophies.flatMap((t) => [t.name, t.requirement]);
        const baseBanned: [string, string][] = [
          ...real.trophies
            .filter((t) => !isTrophyVisible(real, t, mission.slug))
            .flatMap((t): [string, string][] => [
              ["trophy name", t.name],
              ["trophy requirement", t.requirement],
              ["trophy id", `"${t.id}"`],
              ["trophy id", `/${t.id}"`],
            ])
            .filter(([, text]) => !shownText.includes(text)),
          ...real.areas
            .filter((a) => !isAreaVisible(real, a, mission.slug))
            .flatMap((a) =>
              [a.name, ...(a.aliases ?? [])].map((n): [string, string] => [
                "area",
                n,
              ]),
            ),
          ...real.optionalMissions
            .filter((o) => o.opensOrder > mission.order)
            .map((o): [string, string] => ["optional", o.title]),
        ];
        const laterMissions = real.missions.filter(
          (later) =>
            later.order > mission.order && later.slug !== gate?.mission,
        );
        for (const trophy of real.trophies) {
          const detail = trophyDetail(real, mission.slug, new Set(), trophy.id);
          let markup: string;
          try {
            markup = await render(trophy.id);
          } catch {
            expect(detail, `${mission.slug}/${trophy.id}`).toBeNull();
            continue;
          }
          pages++;
          const unlock = detail?.lockedLinks?.unlockTitle;
          const hiddenLinks = trophy.links.filter(
            (id) =>
              !detail?.groups.some((g) => g.rows.some((r) => r.id === id)),
          );
          const hiddenLinkText = hiddenLinks.flatMap(
            (id): [string, string][] => {
              const title =
                real.items.find((i) => i.id === id)?.title ??
                real.optionalMissions.find((o) => o.slug === id)?.title;
              return [
                ["link id", `"${id}"`],
                ["link id", `/${id}"`],
                ...(title ? [["link title", title] as [string, string]] : []),
              ];
            },
          );
          const banned: [string, string][] = [
            ...baseBanned,
            ...hiddenLinkText,
            ...laterMissions
              .filter((later) => later.title !== unlock)
              .map((later): [string, string] => ["mission", later.title]),
          ];
          for (const [kind, text] of banned) {
            if (markup.includes(escaped(text))) {
              leaks.push(`${mission.slug}/${trophy.id}: ${kind} ${text}`);
            }
          }
        }
      }
      expect(leaks).toEqual([]);
      // The sweep proves nothing if every page was the 404.
      expect(pages).toBeGreaterThan(1000);
    },
  );
});
