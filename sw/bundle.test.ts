import { build } from "esbuild";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { swBuildOptions } from "../scripts/build-sw.mjs";
import { SW_KILLED } from "../lib/offline/kill-switch";

// The worker as shipped: bundled the way `pnpm build` does, in memory.
async function bundle(): Promise<string> {
  const result = await build({
    ...swBuildOptions,
    write: false,
    outfile: "sw.js",
  });
  const files = result.outputFiles ?? [];
  expect(files).toHaveLength(1);
  return files[0].text;
}

describe("the bundled worker", () => {
  it("is one script with no Node or build-time references", async () => {
    const code = await bundle();
    expect(code.length).toBeGreaterThan(0);
    expect(code).not.toMatch(/\brequire\(/);
    expect(code).not.toMatch(/node:/);
    expect(code).not.toMatch(/process\.env/);
    expect(code).not.toMatch(/^\s*(import|export)\s/m);
    expect(code).toContain("leonida-pages-v1");
  });

  it("builds the same bytes twice", async () => {
    expect(await bundle()).toBe(await bundle());
  });

  it("registers its events when evaluated as a worker script", async () => {
    const code = await bundle();
    const registered: string[] = [];
    const self = {
      location: { origin: "https://gta.example" },
      addEventListener: (type: string) => registered.push(type),
    };
    // A bare context: nothing from Node's globals leaks in except what a
    // worker also has, so a stray `require` or `process` would throw here.
    const context = vm.createContext({
      self,
      URL,
      Request,
      Response,
      Headers,
      setTimeout,
      Promise,
    });
    vm.runInContext(code, context);
    // A killed worker only installs, then wipes and unregisters on activate.
    expect(registered.sort()).toEqual(
      SW_KILLED
        ? ["activate", "install"]
        : ["activate", "fetch", "install", "message"],
    );
  });
});
