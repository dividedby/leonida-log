import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openDatabase, type OpenedDatabase } from "@/lib/db/open";
import { createRepository, type Repository } from "@/lib/db/repository";
import { tempDbs } from "@/lib/db/test-helpers";
import { spotData } from "@/lib/test-fixtures/curated";

const curated = spotData();
const revalidatePath = vi.hoisted(() => vi.fn());
const state = vi.hoisted(() => ({ repo: null as unknown as Repository }));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/server/data", () => ({
  getCurated: () => curated,
  getRepository: () => state.repo,
}));

const { setItemChecked } = await import("./actions");

const dbs = tempDbs();
let opened: OpenedDatabase;

beforeEach(() => {
  opened = openDatabase(dbs.fresh());
  state.repo = createRepository(opened.db, curated);
  state.repo.setCurrentMission("m3");
  revalidatePath.mockClear();
});

afterEach(() => opened.close());

function form(id: string, checked: string): FormData {
  const fd = new FormData();
  fd.set("id", id);
  fd.set("checked", checked);
  return fd;
}

const ticks = () => [...state.repo.checkedItemIds()].sort();

describe("ticking a collectible spot (ADR 0023)", () => {
  it("writes a visible spot's tick and unticks it", async () => {
    await setItemChecked(form("sp1-02", "true"));
    expect(ticks()).toEqual(["sp1-02"]);
    await setItemChecked(form("sp1-02", "false"));
    expect(ticks()).toEqual([]);
  });

  it("refreshes the set page, the Collections screen, More, the map and Search", async () => {
    await setItemChecked(form("sp1-01", "true"));
    const paths = revalidatePath.mock.calls.map((call) => call.join(" "));
    expect(paths).toEqual(
      expect.arrayContaining([
        "/more/collections",
        "/more/collections/[id] page",
        "/more",
        "/map layout",
        "/search",
      ]),
    );
  });

  it.each([
    { name: "a spot past the current mission", id: "sp1-03" },
    { name: "a spot in a district that opens later", id: "sp1-04" },
    { name: "a spot in a set that is hidden", id: "sp3-01" },
    { name: "a set's id", id: "sp1" },
    { name: "an unknown spot id", id: "sp1-99" },
  ])(
    "rejects $name with the same generic error as a hidden item, and writes nothing",
    async ({ id }) => {
      const hiddenItem = await setItemChecked(form("d", "true")).catch(
        (e: Error) => e,
      );
      await expect(setItemChecked(form(id, "true"))).rejects.toThrow(
        new Error("Invalid request"),
      );
      expect(hiddenItem).toEqual(new Error("Invalid request"));
      expect(ticks()).toEqual([]);
      expect(revalidatePath).not.toHaveBeenCalled();
    },
  );

  it("rejects a tick on a spot hidden again after the position moved back, and keeps the earlier tick", async () => {
    state.repo.setCurrentMission("m6");
    await setItemChecked(form("sp1-04", "true"));
    state.repo.setCurrentMission("m3");
    await expect(setItemChecked(form("sp1-04", "false"))).rejects.toThrow(
      new Error("Invalid request"),
    );
    expect(ticks()).toEqual(["sp1-04"]);
  });
});
