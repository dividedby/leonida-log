import { parse } from "node-html-parser";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MeterStrip } from "./MeterStrip";

const levels = [
  { level: 1, label: "Low" },
  { level: 2, label: "Level 2" },
  { level: 3, label: "High" },
  { level: 4, label: "Top" },
];

const render = () =>
  parse(renderToStaticMarkup(<MeterStrip levels={levels} />));

describe("MeterStrip", () => {
  it("lists each level's number and name in order", () => {
    const items = render().querySelectorAll("li");
    expect(items.map((li) => li.text)).toEqual([
      "1Low",
      "2Level 2",
      "3High",
      "4Top",
    ]);
  });

  it("is an ordered list, so the order is announced", () => {
    expect(render().querySelector("ol")).not.toBeNull();
  });

  it("shades each segment by its level", () => {
    const shades = render()
      .querySelectorAll("li")
      .map((li) => /--l:\s*(\d+)/.exec(li.getAttribute("style") ?? "")?.[1]);
    expect(shades).toEqual(["1", "2", "3", "4"]);
  });

  it("marks no level as the player's", () => {
    const markup = renderToStaticMarkup(<MeterStrip levels={levels} />);
    expect(markup).not.toContain("aria-current");
    expect(markup).not.toContain("aria-selected");
  });
});
