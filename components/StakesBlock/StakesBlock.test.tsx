import { parse } from "node-html-parser";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StakesBlock } from "./StakesBlock";

const render = () =>
  parse(
    renderToStaticMarkup(
      <StakesBlock
        badge="Before Sunset"
        heading="Reach level 3 first"
        lines={["First line.", "Second line."]}
      />,
    ),
  );

describe("StakesBlock", () => {
  it("shows the badge, the heading and one paragraph per line", () => {
    const root = render();
    expect(root.querySelector("span")?.text).toBe("Before Sunset");
    expect(root.querySelector("h2")?.text).toBe("Reach level 3 first");
    expect(root.querySelectorAll("p").map((p) => p.text)).toEqual([
      "First line.",
      "Second line.",
    ]);
  });

  it("is a region named by its heading", () => {
    const root = render();
    const region = root.querySelector("section");
    const id = root.querySelector("h2")?.getAttribute("id");
    expect(id).toBeTruthy();
    expect(region?.getAttribute("aria-labelledby")).toBe(id);
  });

  it("is not a link and holds no form control", () => {
    const root = render();
    expect(root.querySelector("a")).toBeNull();
    expect(root.querySelector("input,button")).toBeNull();
  });
});
