import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadCurated } from "@/lib/curated-load";

const real = loadCurated();
const revalidatePath = vi.hoisted(() => vi.fn());
const setItemCheckedInDb = vi.hoisted(() => vi.fn());

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/lib/server/data", () => ({
  getCurated: () => real,
  getRepository: () => ({
    // The last mission: every item is visible, so ticking one is allowed.
    getProgress: () => ({
      currentMission: real.missions[real.missions.length - 1].slug,
    }),
    setItemChecked: setItemCheckedInDb,
  }),
}));

const { setItemChecked } = await import("./actions");

beforeEach(() => {
  revalidatePath.mockClear();
  setItemCheckedInDb.mockClear();
});

describe("setItemChecked", () => {
  it("refreshes the trophies, Romance and Collections screens, every trophy detail page and set page along with the rest", async () => {
    const form = new FormData();
    form.set("id", real.items[0].id);
    form.set("checked", "true");
    await setItemChecked(form);
    const paths = revalidatePath.mock.calls.map((call) => call.join(" "));
    expect(paths).toEqual(
      expect.arrayContaining([
        "/",
        "/checklist",
        "/stats",
        "/more/trophies",
        "/more/trophies/[id] page",
        "/more/romance",
        "/more/collections",
        "/more/collections/[id] page",
        "/more",
        "/map layout",
        "/search",
      ]),
    );
    expect(setItemCheckedInDb).toHaveBeenCalledWith(real.items[0].id, true);
  });
});
