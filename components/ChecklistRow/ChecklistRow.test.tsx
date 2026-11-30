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

  it("keeps the chip text inside the label, so it joins the checkbox's name", () => {
    expect(markup.indexOf("Closes in 3 missions")).toBeLessThan(
      markup.indexOf("</label>"),
    );
  });
});

describe("ChecklistRow description", () => {
  const markup = renderToStaticMarkup(
    <ChecklistRow
      id="a"
      label="Find the thing"
      checked={false}
      tag="Vice City"
      description="A quiet corner."
      chips={<b>Closes in 3 missions</b>}
    />,
  );

  it("sits under the title and its tag, above the chips, inside the label", () => {
    expect(markup.indexOf("Vice City")).toBeLessThan(
      markup.indexOf("A quiet corner."),
    );
    expect(markup.indexOf("A quiet corner.")).toBeLessThan(
      markup.indexOf("Closes in 3 missions"),
    );
    expect(markup.indexOf("Closes in 3 missions")).toBeLessThan(
      markup.indexOf("</label>"),
    );
  });

  it("is not part of the title's own element", () => {
    const title = parse(markup)
      .querySelectorAll("span")
      .filter((el) => el.text.includes("Find the thing"))
      .at(-1);
    expect(title?.text).not.toContain("A quiet corner.");
  });
});

describe("ChecklistRow spoiler", () => {
  const markup = renderToStaticMarkup(
    <ChecklistRow
      id="ee"
      label="Secret name"
      checked={false}
      tag="Vice City"
      ariaLabel="Easter egg"
      spoiler={<details data-spoiler>bar</details>}
    />,
  );
  const root = parse(markup);

  it("names the checkbox by ariaLabel and keeps the label text out of the row", () => {
    expect(
      root.querySelector('input[type="checkbox"]')?.getAttribute("aria-label"),
    ).toBe("Easter egg");
    expect(markup).not.toContain("Secret name");
  });

  it("puts the spoiler beside the label, not inside it, and the tag after it", () => {
    expect(
      root.querySelector("label")?.querySelector("[data-spoiler]"),
    ).toBeNull();
    expect(markup.indexOf("</label>")).toBeLessThan(
      markup.indexOf("data-spoiler"),
    );
    expect(markup.indexOf("data-spoiler")).toBeLessThan(
      markup.indexOf("Vice City"),
    );
  });

  it("still posts id and checked", () => {
    expect(root.querySelector('input[name="id"]')?.getAttribute("value")).toBe(
      "ee",
    );
    expect(
      root.querySelector('input[name="checked"]')?.getAttribute("value"),
    ).toBe("true");
  });
});
