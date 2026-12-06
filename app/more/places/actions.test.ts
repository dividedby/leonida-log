import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openDatabase, type OpenedDatabase } from "@/lib/db/open";
import {
  createRepository,
  UnknownRefError,
  type Repository,
} from "@/lib/db/repository";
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

const { setPoiFound } = await import("./actions");

const dbs = tempDbs();
let opened: OpenedDatabase;

// At m2: landmark lm1 shows; viewpoint vp1 (m6) and easter egg ee1 (m7) don't.
beforeEach(() => {
  opened = openDatabase(dbs.fresh());
  state.repo = createRepository(opened.db, curated);
  state.repo.setCurrentMission("m2");
  revalidatePath.mockClear();
});

afterEach(() => opened.close());

function form(id: unknown, checked: unknown): FormData {
  const fd = new FormData();
  if (id !== undefined) fd.set("id", id as string);
  if (checked !== undefined) fd.set("checked", checked as string);
  return fd;
}

const marks = () => [...state.repo.poiVisits()].sort();
const rows = () => opened.sqlite.prepare("select poi_id from poi_visits").all();

describe("setPoiFound", () => {
  it("marks a visible discovery POI and refreshes Places, More, the map and Search", async () => {
    await setPoiFound(form("lm1", "true"));
    expect(marks()).toEqual(["lm1"]);
    expect(
      revalidatePath.mock.calls.map((call) => call.join(" ")).sort(),
    ).toEqual(["/map layout", "/more", "/more/places", "/search"]);
  });

  it("unmarks, and a repeated submit in either direction leaves the same state", async () => {
    await setPoiFound(form("lm1", "true"));
    await setPoiFound(form("lm1", "true"));
    expect(marks()).toEqual(["lm1"]);
    await setPoiFound(form("lm1", "false"));
    await setPoiFound(form("lm1", "false"));
    expect(marks()).toEqual([]);
  });

  it.each([
    { name: "a POI past the current mission", id: "vp1", checked: "true" },
    { name: "a hidden easter egg", id: "ee1", checked: "true" },
    { name: "unmarking a hidden POI", id: "vp1", checked: "false" },
    { name: "an unknown id", id: "nope", checked: "true" },
    { name: "a visible training POI", id: "p1", checked: "true" },
    { name: "a visible shop", id: "sh1", checked: "true" },
    { name: "a visible activity", id: "ac1", checked: "true" },
    { name: "a service POI", id: "sv1", checked: "true" },
    { name: "an item id", id: "a", checked: "true" },
    { name: "a challenge id", id: "ch1", checked: "true" },
    { name: "a trophy id", id: "tr1", checked: "true" },
    { name: "a set id", id: "s1", checked: "true" },
    { name: "a mission slug", id: "m1", checked: "true" },
    { name: "a missing id", id: undefined, checked: "true" },
    { name: "a blank id", id: "", checked: "true" },
    { name: "an over-long id", id: "a".repeat(101), checked: "true" },
    { name: "a missing state", id: "lm1", checked: undefined },
    { name: "a state of yes", id: "lm1", checked: "yes" },
    { name: "a numeric state", id: "lm1", checked: "1" },
    { name: "a capitalised state", id: "lm1", checked: "True" },
    { name: "a blank state", id: "lm1", checked: "" },
  ])(
    "rejects $name with the same generic error and writes nothing",
    async ({ id, checked }) => {
      await expect(setPoiFound(form(id, checked))).rejects.toThrow(
        new Error("Invalid request"),
      );
      expect(rows()).toEqual([]);
      expect(revalidatePath).not.toHaveBeenCalled();
    },
  );

  it("rejects a write with no story position", async () => {
    const empty = openDatabase(dbs.fresh());
    state.repo = createRepository(empty.db, curated);
    try {
      await expect(setPoiFound(form("lm1", "true"))).rejects.toThrow(
        new Error("Invalid request"),
      );
      expect(state.repo.poiVisits().size).toBe(0);
    } finally {
      empty.close();
    }
  });

  it("rejects a write to a POI hidden again after the position moved back, and keeps its mark", async () => {
    state.repo.setCurrentMission("m6");
    await setPoiFound(form("vp1", "true"));
    state.repo.setCurrentMission("m2");
    revalidatePath.mockClear();
    await expect(setPoiFound(form("vp1", "true"))).rejects.toThrow(
      new Error("Invalid request"),
    );
    await expect(setPoiFound(form("vp1", "false"))).rejects.toThrow(
      new Error("Invalid request"),
    );
    expect(marks()).toEqual(["vp1"]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("gives the same generic error when the repository itself refuses the id", async () => {
    const real = state.repo;
    state.repo = {
      ...real,
      setPoiFound: () => {
        throw new UnknownRefError("point of interest", "lm1");
      },
    };
    await expect(setPoiFound(form("lm1", "true"))).rejects.toThrow(
      new Error("Invalid request"),
    );
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
