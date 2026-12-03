import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openDatabase, type OpenedDatabase } from "@/lib/db/open";
import { createRepository, type Repository } from "@/lib/db/repository";
import { tempDbs } from "@/lib/db/test-helpers";
import { fixtureData } from "@/lib/test-fixtures/curated";

const revalidatePath = vi.hoisted(() => vi.fn());
const state = vi.hoisted(() => ({ repo: null as unknown as Repository }));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/lib/server/data", () => ({ getRepository: () => state.repo }));

const { setOwnership } = await import("./actions");

const dbs = tempDbs();
let opened: OpenedDatabase;

beforeEach(() => {
  opened = openDatabase(dbs.fresh());
  state.repo = createRepository(opened.db, fixtureData());
  revalidatePath.mockClear();
});

afterEach(() => opened.close());

function form(edition: unknown, owned: unknown): FormData {
  const fd = new FormData();
  if (edition !== undefined) fd.set("edition", edition as string);
  if (owned !== undefined) fd.set("owned", owned as string);
  return fd;
}

describe("setOwnership", () => {
  it("saves the choice and refreshes every page, as the content they show changes", async () => {
    await setOwnership(form("ultimate", "1"));
    expect(state.repo.getProgress().owns).toEqual({
      ultimate: true,
      "gta-plus": false,
    });
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
    await setOwnership(form("ultimate", "0"));
    expect(state.repo.getProgress().owns.ultimate).toBe(false);
  });

  it.each([
    { name: "an unknown edition", edition: "deluxe", owned: "1" },
    { name: "a bad owned value", edition: "ultimate", owned: "true" },
    { name: "a missing owned value", edition: "ultimate", owned: undefined },
    { name: "a missing edition", edition: undefined, owned: "1" },
  ])("rejects $name before any write", async ({ edition, owned }) => {
    await expect(setOwnership(form(edition, owned))).rejects.toThrow(
      "Invalid request",
    );
    expect(state.repo.getProgress().owns).toEqual({
      ultimate: false,
      "gta-plus": false,
    });
    expect(opened.sqlite.prepare("select * from progress").all()).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
