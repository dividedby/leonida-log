import { parse } from "node-html-parser";
import type { HTMLElement } from "node-html-parser";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChecklistRow } from "./ChecklistRow";

const render = (tag?: string) =>
  renderToStaticMarkup(
    <ChecklistRow id="a" label="Find the thing" checked={false} tag={tag} />,
  );

describe("ChecklistRow area tag", () => {
  it("shows the tag inline after the label, inside the label element", () => {
    const markup = render("Vice City");
    expect(markup.indexOf("Find the thing")).toBeLessThan(
      markup.indexOf("Vice City"),
    );
    expect(markup.indexOf("Vice City")).toBeLessThan(
      markup.indexOf("</label>"),
    );
  });

  it("hides the separator dot from assistive tech", () => {
    expect(render("Vice City")).toContain('<span aria-hidden="true">·</span>');
  });

  it("shows no tag text when none is given", () => {
    const markup = render();
    expect(markup).toContain("Find the thing");
    expect(markup).not.toContain("·");
  });
});

describe("ChecklistRow chips", () => {
  const markup = renderToStaticMarkup(
    <ChecklistRow
      id="a"
      label="Find the thing"
      checked={false}
      tag="Vice City"
      chips={<b data-chip>Closes in 3 missions</b>}
    />,
  );
  const root = parse(markup);
  const chip = root.querySelector("[data-chip]");
  // The innermost element holding the label text is the title's own element.
  const title = root
    .querySelectorAll("*")
    .filter((el) => el.text.includes("Find the thing"))
    .at(-1);
  const within = (
    el: HTMLElement | null | undefined,
    ancestor: HTMLElement,
  ) => {
    for (let node = el; node; node = node.parentNode) {
      if (node === ancestor) return true;
    }
    return false;
  };

  it("puts the chip line after the title and its area tag, outside the title's element", () => {
    expect(chip).not.toBeNull();
    expect(title?.text).toContain("Vice City");
    expect(within(chip, title as HTMLElement)).toBe(false);
    expect(markup.indexOf("Vice City")).toBeLessThan(
      markup.indexOf("Closes in 3 missions"),
    );
  });

  it("reads title, tag, then chip text as the checkbox's name", () => {
    // The row's only text is the label's, which names the checkbox.
    const name = root.text;
    expect(name.indexOf("Find the thing")).toBeGreaterThanOrEqual(0);
    expect(name.indexOf("Vice City")).toBeGreaterThan(
      name.indexOf("Find the thing"),
    );
    expect(name.indexOf("Closes in 3 missions")).toBeGreaterThan(
      name.indexOf("Vice City"),
    );
  });
});
