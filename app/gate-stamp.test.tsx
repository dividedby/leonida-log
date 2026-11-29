import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { itemDetail } from "@/lib/checklist";
import { loadCurated } from "@/lib/curated-load";
import { areaSheet } from "@/lib/map";
import { parseStamp } from "@/lib/offline/stamp";
import { trophyDetail } from "@/lib/trophies";

const state = vi.hoisted(() => ({
  progress: {
    currentMission: "tourist-trap" as string | null,
    spoilerMode: "safe",
    theme: "system",
  },
}));
const real = loadCurated();

vi.mock("server-only", () => ({}));
vi.mock("next/font/google", () => ({
  Anton: () => ({ variable: "anton" }),
  Work_Sans: () => ({ variable: "work-sans" }),
}));
vi.mock("@/app/actions", () => ({
  setItemChecked: vi.fn(),
  markMissionDone: vi.fn(),
}));
vi.mock("@/app/stats/actions", () => ({ setStatLevel: vi.fn() }));
vi.mock("@/app/more/actions", () => ({ setTheme: vi.fn() }));
vi.mock("@/app/more/collections/actions", () => ({
  setCollectibleCount: vi.fn(),
}));
vi.mock("@/app/onboarding/actions", () => ({ saveStoryPosition: vi.fn() }));
vi.mock("@/lib/server/data", () => ({
  getCurated: () => real,
  getRepository: () => ({
    getProgress: () => state.progress,
    checkedItemIds: () => new Set<string>(),
    collectibleCounts: () => new Map<string, number>(),
    getStatLevels: () => [],
  }),
}));
// The real PageOpened renders nothing; show the stamp it was given.
vi.mock("@/components/PageOpened/PageOpened", async () => {
  const { createElement } = await import("react");
  return {
    PageOpened: ({ stamp }: { stamp: string }) =>
      createElement("i", { "data-page-opened": stamp }),
  };
});

const { default: RootLayout } = await import("./layout");
const { default: Home } = await import("./page");
const { default: Checklist } = await import("./checklist/page");
const { default: ItemDetail } = await import("./checklist/item/[id]/page");
const { default: Done } = await import("./done/page");
const { default: MapScreen } = await import("./map/page");
const { default: AreaScreen } = await import("./map/[area]/page");
const { default: More } = await import("./more/page");
const { default: Collections } = await import("./more/collections/page");
const { default: Trophies } = await import("./more/trophies/page");
const { default: TrophyDetail } = await import("./more/trophies/[id]/page");
const { default: Onboarding } = await import("./onboarding/page");
const { default: Search } = await import("./search/page");
const { default: Stats } = await import("./stats/page");
const { default: Components } = await import("./components/page");

// A point of no return, so /done renders; an item and an area visible there.
const MISSION = "tourist-trap";
const TROPHY =
  real.trophies.find((t) => trophyDetail(real, MISSION, new Set(), t.id))?.id ??
  "";
const ITEM = real.items.find((i) => itemDetail(real, i.id, MISSION))?.id ?? "";
const AREA =
  real.areas.find((a) => areaSheet(real, MISSION, new Set(), a.slug))?.slug ??
  "";

const pages: [string, string, () => unknown][] = [
  ["app/page.tsx", "/", () => Home()],
  ["app/checklist/page.tsx", "/checklist", () => Checklist()],
  [
    "app/checklist/item/[id]/page.tsx",
    `/checklist/item/${ITEM}`,
    () => ItemDetail({ params: Promise.resolve({ id: ITEM }) }),
  ],
  ["app/done/page.tsx", "/done", () => Done()],
  ["app/map/page.tsx", "/map", () => MapScreen()],
  [
    "app/map/[area]/page.tsx",
    `/map/${AREA}`,
    () => AreaScreen({ params: Promise.resolve({ area: AREA }) }),
  ],
  ["app/more/page.tsx", "/more", () => More()],
  ["app/more/collections/page.tsx", "/more/collections", () => Collections()],
  ["app/more/trophies/page.tsx", "/more/trophies", () => Trophies()],
  [
    "app/more/trophies/[id]/page.tsx",
    `/more/trophies/${TROPHY}`,
    () => TrophyDetail({ params: Promise.resolve({ id: TROPHY }) }),
  ],
  [
    "app/onboarding/page.tsx",
    "/onboarding",
    () => Onboarding({ searchParams: Promise.resolve({}) }),
  ],
  [
    "app/search/page.tsx",
    "/search?q=keys",
    () => Search({ searchParams: Promise.resolve({ q: "keys" }) }),
  ],
  ["app/stats/page.tsx", "/stats", () => Stats()],
  ["app/components/page.tsx", "/components", () => Components()],
];

async function render(page: () => unknown): Promise<string> {
  return renderToStaticMarkup((await page()) as React.ReactElement);
}

const layoutStamp = () =>
  parseStamp(renderToStaticMarkup(RootLayout({ children: null })))?.raw;

const openedStamps = (markup: string) =>
  [...markup.matchAll(/data-page-opened="([^"]*)"/g)].map((m) => m[1]);

beforeEach(() => {
  vi.stubEnv("APP_REVISION", "abcdef0123456789");
  state.progress = {
    currentMission: MISSION,
    spoilerMode: "safe",
    theme: "system",
  };
});
afterEach(() => vi.unstubAllEnvs());

describe("every page renders PageOpened with the layout's stamp", () => {
  it.each(pages)("%s (%s)", async (_file, _url, page) => {
    const stamp = layoutStamp();
    expect(stamp).toBeDefined();
    expect(openedStamps(await render(page))).toEqual([stamp]);
  });

  it.each(pages)("%s follows the spoiler mode", async (_file, _url, page) => {
    state.progress = { ...state.progress, spoilerMode: "open" };
    const stamp = layoutStamp();
    expect(openedStamps(await render(page))).toEqual([stamp]);
  });

  it("stamps onboarding for a visitor with no story position", async () => {
    state.progress = { ...state.progress, currentMission: null };
    const markup = await render(() =>
      Onboarding({ searchParams: Promise.resolve({}) }),
    );
    expect(openedStamps(markup)).toEqual([layoutStamp()]);
  });

  it("gives a different stamp at a different mission", async () => {
    const before = openedStamps(await render(pages[0][2]));
    state.progress = { ...state.progress, currentMission: "ambulance-chaser" };
    const after = openedStamps(await render(pages[0][2]));
    expect(after).toEqual([layoutStamp()]);
    expect(after).not.toEqual(before);
  });
});

describe("page files", () => {
  const appDir = fileURLToPath(new URL(".", import.meta.url));
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory()
        ? files(join(dir, entry.name))
        : entry.name === "page.tsx"
          ? [join(dir, entry.name)]
          : [],
    );
  const found = files(appDir).map((f) =>
    relative(join(appDir, ".."), f).split(sep).join("/"),
  );

  it("each renders <GateStamp />", () => {
    expect(found.length).toBeGreaterThan(0);
    const missing = found.filter(
      (f) =>
        !readFileSync(join(appDir, "..", f), "utf8").includes("<GateStamp"),
    );
    expect(missing).toEqual([]);
  });

  it("are all covered by the table above", () => {
    expect(found.sort()).toEqual(pages.map(([file]) => file).sort());
  });
});
