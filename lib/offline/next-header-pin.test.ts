import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { ACTION_REDIRECT_HEADER } from "./sw-types";

// Rule 7 of ADR 0013 relies on Next's server action redirect header. If a
// Next upgrade renames it, this fails instead of the wipe silently missing.
const nextDir = dirname(
  createRequire(import.meta.url).resolve("next/package.json"),
);

describe("the installed Next still uses the action redirect header", () => {
  it("the worker watches the header Next sets", () => {
    expect(ACTION_REDIRECT_HEADER).toBe("x-action-redirect");
  });

  it.each([
    ["sets it", "dist/server/app-render/action-handler.js"],
    [
      "reads it",
      "dist/client/components/router-reducer/reducers/server-action-reducer.js",
    ],
  ])("Next %s", (_what, file) => {
    const source = readFileSync(join(nextDir, file), "utf8");
    expect(source).toContain(ACTION_REDIRECT_HEADER);
  });
});
