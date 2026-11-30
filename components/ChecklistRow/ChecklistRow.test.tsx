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

/** Markup with the form-replay script dropped and the CSS-module hash off each class. */
const normalised = (markup: string) =>
  markup
    .replace(/<script>[\s\S]*<\/script>/, "")
    .replace(
      /class="([^"]*)"/g,
      (_m, names: string) =>
        `class="${names.replace(/_([A-Za-z]+)_[0-9a-f]{6}/g, "$1")}"`,
    );

const FORM_OPEN =
  '<form action="javascript:throw new Error(&#x27;React form unexpectedly submitted.&#x27;)">';

describe("ChecklistRow without description or spoiler", () => {
  // Captured from the component before it gained those props: existing
  // callers must keep rendering exactly this.
  it.each([
    {
      name: "a plain row",
      row: <ChecklistRow id="a" label="Find" checked={false} />,
      html: `${FORM_OPEN}<input type="hidden" name="id" value="a"/><input type="hidden" name="checked" value="true"/><div class="item"><label class="row"><span class="control"><input class="input" type="checkbox"/><span class="box" aria-hidden="true"></span></span><span class="body"><span class="label">Find</span></span></label></div></form>`,
    },
    {
      name: "a row with a tag, chips and a details link",
      row: (
        <ChecklistRow
          id="b"
          label="Find"
          checked
          tag="Vice City"
          chips={<b>Chip</b>}
          href="/x/y"
        />
      ),
      html: `${FORM_OPEN}<input type="hidden" name="id" value="b"/><input type="hidden" name="checked" value="false"/><div class="item"><label class="row"><span class="control"><input class="input" type="checkbox" checked=""/><span class="box" aria-hidden="true"></span></span><span class="body"><span class="label">Find<span class="tag"> <span class="tagText"><span aria-hidden="true">·</span> Vice City</span></span></span><span class="chips"><b>Chip</b></span></span></label><a class="details" aria-label="Details: Find" href="/x/y"><svg width="8" height="14" viewBox="0 0 8 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m1 1 6 6-6 6"></path></svg></a></div></form>`,
    },
    {
      name: "a disabled row",
      row: <ChecklistRow id="c" label="Find" checked={false} disabled />,
      html: `${FORM_OPEN}<input type="hidden" name="id" value="c"/><input type="hidden" name="checked" value="true"/><div class="item off"><label class="row"><span class="control"><input class="input" type="checkbox" disabled=""/><span class="box" aria-hidden="true"></span></span><span class="body"><span class="label">Find</span></span></label></div></form>`,
    },
  ])("renders $name exactly as before", ({ row, html }) => {
    expect(normalised(renderToStaticMarkup(row))).toBe(html);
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
