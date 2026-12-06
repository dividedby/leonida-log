import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openDatabase, type OpenedDatabase } from "@/lib/db/open";
import { createRepository, type Repository } from "@/lib/db/repository";
import { tempDbs } from "@/lib/db/test-helpers";
import { fixtureData } from "@/lib/test-fixtures/curated";

const curated = fixtureData();
const revalidatePath = vi.hoisted(() => vi.fn());
const state = vi.hoisted(() => ({ repo: null as unknown as Repository }));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/lib/server/data", () => ({
  getCurated: () => curated,
  getRepository: () => state.repo,
}));

const { setCollectibleCount } = await import("./actions");

const dbs = tempDbs();
let opened: OpenedDatabase;

beforeEach(() => {
  opened = openDatabase(dbs.fresh());
  state.repo = createRepository(opened.db, curated);
  state.repo.setCurrentMission("m2");
  revalidatePath.mockClear();
});

afterEach(() => opened.close());

function form(id: unknown, found: unknown): FormData {
  const fd = new FormData();
  if (id !== undefined) fd.set("id", id as string);
  if (found !== undefined) fd.set("found", found as string);
  return fd;
}

const counts = () => Object.fromEntries(state.repo.collectibleCounts());

describe("setCollectibleCount", () => {
  it("writes a visible set's count and refreshes only the Collections screen, a set's page and More", async () => {
    await setCollectibleCount(form("s1", "12"));
    expect(counts()).toEqual({ s1: 12 });
    expect(
      revalidatePath.mock.calls.map((call) => call.join(" ")).sort(),
    ).toEqual(["/more", "/more/collections", "/more/collections/[id] page"]);
  });

  it("takes 0 and the total, and a repeated submit leaves the same row", async () => {
    await setCollectibleCount(form("s1", "20"));
    await setCollectibleCount(form("s1", "20"));
    await setCollectibleCount(form("s2", "0"));
    expect(counts()).toEqual({ s1: 20, s2: 0 });
  });

  it("moves a count down as well as up", async () => {
    await setCollectibleCount(form("s1", "12"));
    await setCollectibleCount(form("s1", "11"));
    expect(counts()).toEqual({ s1: 11 });
  });

  it.each([
    { name: "a set past the current mission", id: "s5", found: "1" },
    { name: "a set whose area is hidden", id: "s4", found: "1" },
    { name: "an unknown id", id: "nope", found: "1" },
    { name: "an item id", id: "a", found: "1" },
    { name: "a trophy id", id: "tr1", found: "1" },
    { name: "a mission slug", id: "m1", found: "1" },
    { name: "a count over the total", id: "s1", found: "21" },
    { name: "a count far over the total", id: "s1", found: "99999" },
    { name: "a negative count", id: "s1", found: "-1" },
    { name: "a fractional count", id: "s1", found: "1.5" },
    { name: "a blank count", id: "s1", found: "" },
    { name: "a padded count", id: "s1", found: "01" },
    { name: "a missing id", id: undefined, found: "1" },
    { name: "a missing count", id: "s1", found: undefined },
  ])(
    "rejects $name with the same generic error and writes nothing",
    async ({ id, found }) => {
      await expect(setCollectibleCount(form(id, found))).rejects.toThrow(
        new Error("Invalid request"),
      );
      expect(counts()).toEqual({});
      expect(revalidatePath).not.toHaveBeenCalled();
    },
  );

  it("rejects a write with no story position", async () => {
    const empty = openDatabase(dbs.fresh());
    state.repo = createRepository(empty.db, curated);
    try {
      await expect(setCollectibleCount(form("s1", "1"))).rejects.toThrow(
        new Error("Invalid request"),
      );
      expect(counts()).toEqual({});
    } finally {
      empty.close();
    }
  });

  it("rejects a write to a set hidden again after the position moved back, and keeps its count", async () => {
    state.repo.setCurrentMission("m6");
    await setCollectibleCount(form("s6", "4"));
    state.repo.setCurrentMission("m2");
    await expect(setCollectibleCount(form("s6", "5"))).rejects.toThrow(
      new Error("Invalid request"),
    );
    expect(counts()).toEqual({ s6: 4 });
  });
});
