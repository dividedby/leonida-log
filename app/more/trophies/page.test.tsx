import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadCurated } from "@/lib/curated-load";
import { isAreaVisible, isTrophyVisible, nextGate } from "@/lib/gates";
import { trophiesView } from "@/lib/trophies";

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

const { default: Trophies } = await import("./page");

const render = () => renderToStaticMarkup(Trophies());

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

/** One labelled section's markup. Sections don't nest. */
const section = (markup: string, title: string) => {
  const start = markup.indexOf(`aria-label="${title}"`);
  expect(start, title).toBeGreaterThan(-1);
  return markup.slice(start, markup.indexOf("</section>", start));
};

beforeEach(() => {
  state.current = "ambulance-chaser";
  state.checked = new Set();
});

describe("/more/trophies", () => {
  it("sends a visitor with no story position to onboarding", async () => {
    state.current = null;
    expect(await thrownDigest(render)).toMatch(/^NEXT_REDIRECT;.*\/onboarding/);
  });

  it("heads the page More, Trophies and the earned count over visible trophies", () => {
    const view = trophiesView(real, "ambulance-chaser", new Set());
    state.checked = new Set(view.sections[0].rows.slice(0, 2).map((r) => r.id));
    const markup = render();
    expect(markup).toContain(">More<");
    expect(markup).toContain(">Trophies<");
    expect(markup).toContain(`2 of ${view.header.visible} earned so far`);
  });

  it("orders the sections as the view does, each with done/total over its visible rows", () => {
    const view = trophiesView(real, "ambulance-chaser", new Set());
    const markup = render();
    let last = -1;
    for (const s of view.sections) {
      const html = section(markup, s.title);
      expect(markup.indexOf(html)).toBeGreaterThan(last);
      last = markup.indexOf(html);
      expect(html).toContain(`>0/${s.total}<`);
      expect(html.match(/type="checkbox"/g)).toHaveLength(s.rows.length);
    }
  });

  it("shows a visible trophy with its grade, its requirement and the linked chip", () => {
    const view = trophiesView(real, "ambulance-chaser", new Set());
    const row = view.sections
      .flatMap((s) => s.rows)
      .find((r) => r.linked !== null);
    expect(row, "a visible trophy with links").toBeDefined();
    if (!row?.linked) return;
    const markup = render();
    expect(markup).toContain(escaped(row.name));
    expect(markup).toContain(escaped(row.requirement));
    expect(markup).toContain(`${row.grade}`);
    expect(markup).toContain(
      `${row.linked.done} of ${row.linked.total} linked done`,
    );
    expect(markup).toContain(`href="${row.href}"`);
  });

  it("gives a trophy with no visible link no chip and no details link", () => {
    const view = trophiesView(real, "ambulance-chaser", new Set());
    const row = view.sections
      .flatMap((s) => s.rows)
      .find((r) => r.linked === null);
    expect(row, "a visible trophy without links").toBeDefined();
    if (!row) return;
    const markup = render();
    expect(markup).toContain(escaped(row.name));
    expect(markup).not.toContain(`/more/trophies/${row.id}"`);
  });

  it("shows a ticked trophy as checked", () => {
    const view = trophiesView(real, "ambulance-chaser", new Set());
    state.checked = new Set([view.sections[0].rows[0].id]);
    expect(section(render(), view.sections[0].title)).toMatch(
      /type="checkbox"[^>]*checked=""/,
    );
  });

  it("ends a section with hidden trophies in its LockedRow, naming the unlock mission", () => {
    const view = trophiesView(real, "ambulance-chaser", new Set());
    const locked = view.sections.find((s) => s.locked !== null)?.locked;
    expect(locked).toBeTruthy();
    expect(render()).toContain(
      `${locked?.count} more ${locked?.count === 1 ? "unlocks" : "unlock"} after ${escaped(locked?.unlockTitle ?? "")}`,
    );
  });

  it("shows no LockedRow once every trophy is visible", () => {
    state.current = real.missions[real.missions.length - 1].slug;
    expect(render()).not.toMatch(/unlock after/);
  });

  it(
    "names no hidden trophy, link or later mission, at every mission on the real data",
    { timeout: 120_000 },
    () => {
      const items = new Map<string, string>([
        ...real.items.map((i): [string, string] => [i.id, i.title]),
        ...real.optionalMissions.map((o): [string, string] => [
          o.slug,
          o.title,
        ]),
      ]);
      const leaks: string[] = [];
      for (const mission of real.missions) {
        state.current = mission.slug;
        const markup = render();
        const view = trophiesView(real, mission.slug, state.checked);
        const gate = nextGate(real, mission.slug);
        const unlocks = new Set(
          view.sections.flatMap((s) =>
            s.locked ? [s.locked.unlockTitle] : [],
          ),
        );
        const shown = real.trophies.filter((t) =>
          isTrophyVisible(real, t, mission.slug),
        );
        const shownText = shown.flatMap((t) => [t.name, t.requirement]);
        const banned: [string, string][] = [
          ...real.trophies
            .filter((t) => !isTrophyVisible(real, t, mission.slug))
            .flatMap((t): [string, string][] => [
              ["trophy name", t.name],
              ["trophy requirement", t.requirement],
              ["trophy id", `"${t.id}"`],
              ["trophy id", `/${t.id}"`],
            ])
            .filter(([, text]) => !shownText.includes(text)),
          // The list names no linked entry at all, only counts.
          ...[...items].flatMap(([id, title]): [string, string][] => [
            ["link id", `"${id}"`],
            ["link id", `/${id}"`],
            ["link title", title],
          ]),
          ...real.areas
            .filter((a) => !isAreaVisible(real, a, mission.slug))
            .flatMap((a) =>
              [a.name, ...(a.aliases ?? [])].map((n): [string, string] => [
                "area",
                n,
              ]),
            ),
          ...real.missions
            .filter(
              (later) =>
                later.order > mission.order &&
                later.slug !== gate?.mission &&
                !unlocks.has(later.title),
            )
            .map((later): [string, string] => ["mission", later.title]),
        ];
        for (const [kind, text] of banned) {
          // A shown trophy may carry a linked title in its own text: the
          // trophy "Spin On This!" names its mission "Spin On This".
          if (shownText.some((s) => s.includes(text))) continue;
          if (markup.includes(escaped(text))) {
            leaks.push(`${mission.slug}: ${kind} ${text}`);
          }
        }
      }
      expect(leaks).toEqual([]);
    },
  );

  it("has hidden trophies to leak at the first mission", () => {
    const first = real.missions[0].slug;
    expect(
      real.trophies.filter((t) => !isTrophyVisible(real, t, first)).length,
    ).toBeGreaterThan(10);
  });
});
