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
  state.repo.setCurrentMission("m6");
  revalidatePath.mockClear();
});

afterEach(() => opened.close());

function form(id: string, found: string): FormData {
  const fd = new FormData();
  fd.set("id", id);
  fd.set("found", found);
  return fd;
}

const counts = () => Object.fromEntries(state.repo.collectibleCounts());

describe("setCollectibleCount with spots (ADR 0023)", () => {
  it("rejects a write to a complete set with the generic error, before any write", async () => {
    await expect(setCollectibleCount(form("sp1", "2"))).rejects.toThrow(
      new Error("Invalid request"),
    );
    expect(counts()).toEqual({});
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("keeps a stored count on a set that later became complete, and still rejects the write", async () => {
    // A count stored while the set was partial (the data later listed the rest).
    state.repo.setCollectibleCount("sp1", 3);
    await expect(setCollectibleCount(form("sp1", "4"))).rejects.toThrow(
      new Error("Invalid request"),
    );
    expect(counts()).toEqual({ sp1: 3 });
  });

  it("still writes a partial set's count", async () => {
    await setCollectibleCount(form("sp2", "5"));
    expect(counts()).toEqual({ sp2: 5 });
  });

  it("still writes a set that lists no spots", async () => {
    await setCollectibleCount(form("s1", "5"));
    expect(counts()).toEqual({ s1: 5 });
  });

  it("gives a complete set and a hidden complete set the same error", async () => {
    state.repo.setCurrentMission("m4");
    const errors = [];
    for (const id of ["sp1", "sp3"]) {
      errors.push(
        await setCollectibleCount(form(id, "1")).catch((e: Error) => e.message),
      );
    }
    expect(errors).toEqual(["Invalid request", "Invalid request"]);
  });

  it("refreshes the set page too when it writes", async () => {
    await setCollectibleCount(form("sp2", "5"));
    expect(
      revalidatePath.mock.calls.map((call) => call.join(" ")).sort(),
    ).toEqual(["/more", "/more/collections", "/more/collections/[id] page"]);
  });
});
