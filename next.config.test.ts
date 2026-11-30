import { describe, expect, it } from "vitest";
import nextConfig from "./next.config";

describe("next.config headers", () => {
  it("serves the /sw.js cleanup stub as JavaScript that no cache keeps, with no wider scope", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    const sw = rules.find((rule) => rule.source === "/sw.js");
    expect(sw).toBeDefined();
    const headers = Object.fromEntries(
      sw!.headers.map(({ key, value }) => [key.toLowerCase(), value]),
    );
    expect(headers["cache-control"]).toBe(
      "no-cache, no-store, must-revalidate",
    );
    expect(headers["content-type"]).toBe(
      "application/javascript; charset=utf-8",
    );
    expect(headers).not.toHaveProperty("service-worker-allowed");
  });
});
