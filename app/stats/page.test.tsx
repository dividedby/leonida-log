import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadCurated } from "@/lib/curated-load";
import { isAreaVisible, isTrainingVisible, nextGate } from "@/lib/gates";
import { statsHowTo } from "@/lib/stats";
import { thrownDigest } from "@/lib/test-fixtures/next";

const state = vi.hoisted(() => ({
  current: null as string | null,
  checked: new Set<string>(),
}));
const real = loadCurated();

vi.mock("server-only", () => ({}));
vi.mock("@/app/actions", () => ({ setItemChecked: vi.fn() }));
vi.mock("./actions", () => ({ setStatLevel: vi.fn() }));
vi.mock("@/lib/server/data", () => ({
  getCurated: () => real,
  getRepository: () => ({
    getProgress: () => ({ currentMission: state.current }),
    checkedItemIds: () => state.checked,
    getStatLevels: () => [],
  }),
}));

const { default: Stats } = await import("./page");

const render = () => renderToStaticMarkup(Stats());

/** What React writes for text: the same escaping, so a title with an apostrophe still matches. */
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

beforeEach(() => {
  state.current = "ambulance-chaser";
  state.checked = new Set();
});

describe("/stats", () => {
  it("sends a visitor with no story position to onboarding", async () => {
    state.current = null;
    expect(await thrownDigest(render)).toMatch(/^NEXT_REDIRECT;.*\/onboarding/);
  });

  it("keeps the stat cards, and drops the Tip chip line", () => {
    const markup = render();
    expect(markup).toContain("Jason");
    expect(markup).toContain("Lucia");
    expect(markup).not.toContain(">Tip<");
    expect(markup).not.toContain("Strength and Cardio can slip");
  });

  it("orders the sections: How stats rise, Where to train, Fitness challenges", () => {
    const markup = render();
    const at = (text: string) => markup.indexOf(text);
    expect(at("How stats rise")).toBeGreaterThan(at("Lucia"));
    expect(at("Where to train")).toBeGreaterThan(at("How stats rise"));
    expect(at("Fitness challenges")).toBeGreaterThan(at("Where to train"));
  });

  it("shows each visible rule as its stat in bold and the rule, with no checkbox", () => {
    const rules = section(render(), "How stats rise");
    expect(rules).toMatch(/<b[^>]*>Strength<\/b>/);
    expect(rules).toMatch(/<b[^>]*>Cardio<\/b>/);
    expect(rules).toMatch(/<b[^>]*>Focus<\/b>/);
    expect(rules).toContain("never slips");
    expect(rules).not.toContain('type="checkbox"');
    // A heading with no count beside it.
    expect(rules).not.toMatch(/<span class="[^"]*count[^"]*">/);
  });

  it("shows a reached place with its name, area, stat, fee and countdown", () => {
    state.current = "down-to-earth";
    const places = section(render(), "Where to train");
    expect(places).toContain("Jason&#x27;s back-deck weights");
    expect(places).toContain("Key Lento");
    expect(places).toMatch(/Strength · Free/);
    expect(places).toContain("Closes in 6 missions");
    // No checkbox and no chevron on a place.
    expect(places).not.toContain('type="checkbox"');
    expect(places).not.toContain("<a ");
    // Its count is the visible places only.
    expect(places).toMatch(/<span class="[^"]*count[^"]*">1<\/span>/);
  });

  // The back-deck weights close at Tourist Trap, 6 missions on from Down to Earth.
  it.each([
    { current: "down-to-earth", label: "Closes in 6 missions", soon: false },
    { current: "day-release", label: "Closes in 4 missions", soon: false },
    { current: "swamped", label: "Closes in 3 missions", soon: true },
    {
      current: "recalibration",
      label: "Do this before your next story mission",
      soon: true,
    },
  ])(
    'shows "Soon lost" on a place only within 3 missions of closing ($current)',
    ({ current, label, soon }) => {
      state.current = current;
      const places = section(render(), "Where to train");
      expect(places).toContain(label);
      expect(places.includes("Soon lost")).toBe(soon);
    },
  );

  it("shows the motel pool weights with no countdown once the motel is reached", () => {
    const places = section(render(), "Where to train");
    expect(places).toContain("Starlet Motel pool weights");
    expect(places).toContain("Port Gellhorn");
    expect(places).not.toContain("Closes in");
    expect(places).not.toContain("Soon lost");
  });

  it("shows a place with no countdown and no chips", () => {
    state.current = "making-gainz";
    const places = section(render(), "Where to train");
    expect(places).toContain("Ajax Gym");
    expect(places).toMatch(/Strength · \$1,800/);
  });

  it("lists a place's stats as the data has them", () => {
    state.current = "making-gainz";
    expect(section(render(), "Where to train")).toContain(
      "Strength, Cardio · $600",
    );
  });

  it("shows a challenge as a tickable row with done/total and no details link", () => {
    state.checked = new Set(["foot-travel"]);
    const view = statsHowTo(real, "ambulance-chaser", state.checked);
    const challenges = section(render(), "Fitness challenges");
    expect(challenges).toContain("Foot Travel");
    expect(challenges).toContain(`>1/${view.challenges.total}<`);
    expect(challenges.match(/type="checkbox"/g)).toHaveLength(
      view.challenges.total,
    );
    expect(challenges).toMatch(/type="checkbox"[^>]*checked=""/);
    expect(challenges).not.toContain("Details:");
    expect(challenges).not.toContain("<a ");
  });

  it("ends a section with hidden entries in its LockedRow, naming the unlock mission", () => {
    const view = statsHowTo(real, "ambulance-chaser", state.checked);
    const places = section(render(), "Where to train");
    expect(view.places.locked).not.toBeNull();
    expect(places).toContain(
      `${view.places.locked?.count} more unlock after ${escaped(view.places.locked?.unlockTitle ?? "")}`,
    );
  });

  it("shows no LockedRow once every entry is reached", () => {
    state.current = real.missions[real.missions.length - 1].slug;
    expect(render()).not.toMatch(/unlock after/);
  });

  it(
    "names no hidden rule, place, challenge or area and no later mission, at every mission on the real data",
    {
      timeout: 120_000,
    },
    () => {
      const { rules, challenges } = real.training;
      const places = real.pois.filter((p) => p.kind === "training");
      const leaks: string[] = [];
      for (const mission of real.missions) {
        state.current = mission.slug;
        const markup = render();
        const view = statsHowTo(real, mission.slug, state.checked);
        const gate = nextGate(real, mission.slug);
        const unlocks = new Set(
          [view.rules, view.places, view.challenges].flatMap((s) =>
            s.locked ? [s.locked.unlockTitle] : [],
          ),
        );
        const banned: [string, string][] = [
          ...rules
            .filter((r) => !isTrainingVisible(real, r, mission.slug))
            .map((r): [string, string] => ["rule", r.line]),
          ...places
            .filter((p) => !isTrainingVisible(real, p, mission.slug))
            .map((p): [string, string] => ["place", p.name]),
          ...challenges
            .filter((c) => !isTrainingVisible(real, c, mission.slug))
            .flatMap((c): [string, string][] => [
              ["challenge", c.title],
              ["challenge", c.requirement],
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
          if (markup.includes(escaped(text))) {
            leaks.push(`${mission.slug}: ${kind} "${text}"`);
          }
        }
      }
      expect(leaks).toEqual([]);
    },
  );

  it("has hidden entries to leak at the first mission", () => {
    // The sweep proves nothing if everything is visible from the start.
    const first = real.missions[0].slug;
    const { challenges } = real.training;
    const places = real.pois.filter((p) => p.kind === "training");
    expect(
      places.filter((p) => !isTrainingVisible(real, p, first)).length,
    ).toBeGreaterThan(3);
    expect(
      challenges.filter((c) => !isTrainingVisible(real, c, first)).length,
    ).toBeGreaterThan(1);
  });
});
