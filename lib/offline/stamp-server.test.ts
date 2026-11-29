import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { gateStamp } = await import("./stamp-server");
const { parseStamp } = await import("./stamp");

const base = { currentMission: "tourist-trap", spoilerMode: "safe" } as const;

afterEach(() => vi.unstubAllEnvs());

describe("gateStamp", () => {
  it("is the same for the same inputs", () => {
    vi.stubEnv("APP_REVISION", "abcdef0123456789");
    expect(gateStamp(base)).toBe(gateStamp({ ...base }));
  });

  it("differs when the current mission differs", () => {
    vi.stubEnv("APP_REVISION", "abcdef0123456789");
    expect(gateStamp(base)).not.toBe(
      gateStamp({ ...base, currentMission: "ambulance-chaser" }),
    );
  });

  it("differs when the spoiler mode differs", () => {
    vi.stubEnv("APP_REVISION", "abcdef0123456789");
    expect(gateStamp(base)).not.toBe(
      gateStamp({ ...base, spoilerMode: "open" }),
    );
  });

  it("differs when the revision differs, even past the 12 characters shown in the stamp", () => {
    vi.stubEnv("APP_REVISION", "abcdef0123456789");
    const one = gateStamp(base);
    vi.stubEnv("APP_REVISION", "abcdef0123456780");
    const two = gateStamp(base);
    expect(one).not.toBe(two);
    expect(one.split(".")[0]).toBe(two.split(".")[0]);
  });

  it("ignores everything else on the progress record", () => {
    vi.stubEnv("APP_REVISION", "abcdef0123456789");
    const light = { ...base, theme: "light", updatedAt: 1 };
    const dark = { ...base, theme: "dark", updatedAt: 2 };
    expect(gateStamp(light)).toBe(gateStamp(dark));
  });

  it("gives no mission the stamp of any mission", () => {
    vi.stubEnv("APP_REVISION", "abcdef0123456789");
    const none = gateStamp({ currentMission: null, spoilerMode: "safe" });
    for (const slug of ["null", "none", "tourist-trap"]) {
      expect(none).not.toBe(gateStamp({ ...base, currentMission: slug }));
    }
  });

  it("starts with the first 12 characters of the revision", () => {
    vi.stubEnv("APP_REVISION", "abcdef0123456789");
    expect(gateStamp(base)).toMatch(/^abcdef012345\.[0-9a-f]{32}$/);
  });

  it.each([undefined, ""])("uses `dev` when the revision is %j", (value) => {
    vi.stubEnv("APP_REVISION", value);
    expect(gateStamp(base)).toMatch(/^dev\.[0-9a-f]{32}$/);
  });

  it("reads the revision at call time", () => {
    vi.stubEnv("APP_REVISION", "first");
    const one = gateStamp(base);
    vi.stubEnv("APP_REVISION", "second");
    expect(gateStamp(base)).not.toBe(one);
  });

  it("accepts the Dockerfile's `unknown` as a revision", () => {
    vi.stubEnv("APP_REVISION", "unknown");
    expect(
      parseStamp(`<html data-gate-stamp="${gateStamp(base)}">`),
    ).toMatchObject({ rev: "unknown" });
  });

  it.each([
    ["a full git sha", "0123456789abcdef0123456789abcdef01234567"],
    ["dev", undefined],
    ["a short revision", "v1"],
  ])("makes a stamp parseStamp accepts (%s)", (_name, revision) => {
    vi.stubEnv("APP_REVISION", revision);
    const stamp = gateStamp(base);
    expect(parseStamp(`<html data-gate-stamp="${stamp}">`)?.raw).toBe(stamp);
  });

  it("replaces characters parseStamp rejects in the revision part", () => {
    vi.stubEnv("APP_REVISION", "v1/2+x");
    const stamp = gateStamp(base);
    expect(stamp).toMatch(/^v1-2-x\./);
    expect(parseStamp(`<html data-gate-stamp="${stamp}">`)?.raw).toBe(stamp);
  });

  it("hashes the unsanitised, untruncated revision", () => {
    vi.stubEnv("APP_REVISION", "v1/2+x");
    const one = gateStamp(base);
    vi.stubEnv("APP_REVISION", "v1-2-x");
    expect(gateStamp(base)).not.toBe(one);
  });

  it.each([
    ["a mission", "abcdef0123456789", "tourist-trap", "safe"],
    ["no mission", "abcdef0123456789", null, "open"],
    ["no revision", undefined, "tourist-trap", "open"],
  ] as const)(
    "matches an independent SHA-256 (%s)",
    (_n, rev, mission, mode) => {
      vi.stubEnv("APP_REVISION", rev);
      const full = rev ?? "dev";
      const hex = createHash("sha256")
        .update(`${full}\n${mission ?? ""}\n${mode}`)
        .digest("hex");
      expect(gateStamp({ currentMission: mission, spoilerMode: mode })).toBe(
        `${full.slice(0, 12)}.${hex.slice(0, 32)}`,
      );
    },
  );

  it("matches a pinned stamp", () => {
    vi.stubEnv("APP_REVISION", "0123456789abcdef0123");
    expect(
      gateStamp({ currentMission: "tourist-trap", spoilerMode: "safe" }),
    ).toBe("0123456789ab.cfaa8cc0a477a12753f28ea8c55ea3aa");
  });

  it("carries the mission only as a digest", () => {
    vi.stubEnv("APP_REVISION", "abcdef0123456789");
    expect(gateStamp(base)).not.toContain("tourist");
  });
});
