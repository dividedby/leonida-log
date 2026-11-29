import { parse } from "node-html-parser";
import type { HTMLElement } from "node-html-parser";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OfflinePreview } from "@/lib/offline/store";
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

describe("ChecklistRow offline", () => {
  const html = (offline: boolean) =>
    renderToStaticMarkup(
      <OfflinePreview offline={offline}>
        <ChecklistRow
          id="a"
          label="Find the thing"
          checked={false}
          tag="Vice City"
          href="/checklist/a"
        />
      </OfflinePreview>,
    );
  const box = (offline: boolean) =>
    parse(html(offline)).querySelector('input[type="checkbox"]');

  it.each([
    [true, true],
    [false, false],
  ])("offline=%s: checkbox disabled=%s", (offline, disabled) => {
    expect(box(offline)?.hasAttribute("disabled")).toBe(disabled);
  });

  it("keeps the row text and the details link", () => {
    const root = parse(html(true));
    expect(root.querySelector("label")?.text).toBe(
      parse(html(false)).querySelector("label")?.text,
    );
    expect(root.querySelector("a")?.getAttribute("href")).toBe("/checklist/a");
  });
});
