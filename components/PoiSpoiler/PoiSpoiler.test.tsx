import { readFileSync } from "node:fs";
import { parse } from "node-html-parser";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PoiSpoiler } from "./PoiSpoiler";

const render = (description?: string) =>
  parse(
    renderToStaticMarkup(
      <PoiSpoiler name="Hidden Tune" description={description} />,
    ),
  );

describe("PoiSpoiler", () => {
  it("is a closed details element whose summary reads Easter egg and Tap to reveal", () => {
    const details = render().querySelector("details");
    expect(details).not.toBeNull();
    expect(details?.hasAttribute("open")).toBe(false);
    const summary = details?.querySelector("summary");
    expect(summary?.text).toContain("Easter egg");
    expect(summary?.text).toContain("Tap to reveal");
  });

  it("keeps the name and description out of the summary, inside the details", () => {
    const root = render("A hidden tune plays here.");
    const summary = root.querySelector("summary");
    expect(summary?.text).not.toContain("Hidden Tune");
    expect(summary?.text).not.toContain("A hidden tune");
    const details = root.querySelector("details");
    expect(details?.text).toContain("Hidden Tune");
    expect(details?.text).toContain("A hidden tune plays here.");
  });

  it("renders no description line when there is none", () => {
    expect(
      render().querySelector("details")?.querySelectorAll("p"),
    ).toHaveLength(1);
  });

  it("is server-only: no client directive and no handlers", () => {
    const source = readFileSync(
      new URL("./PoiSpoiler.tsx", import.meta.url),
      "utf8",
    );
    expect(source).not.toMatch(/["']use client["']/);
    expect(source).not.toMatch(/\bon[A-Z]\w*=/);
  });
});
