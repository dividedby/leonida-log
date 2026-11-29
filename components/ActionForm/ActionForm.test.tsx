import { readFileSync } from "node:fs";
import Link from "next/link";
import { parse } from "node-html-parser";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OfflinePreview } from "@/lib/offline/store";
import { ActionForm } from "./ActionForm";

const render = (offline: boolean, className?: string) =>
  parse(
    renderToStaticMarkup(
      <OfflinePreview offline={offline}>
        <ActionForm action={async () => {}} className={className}>
          <button type="submit">Save</button>
          <Link href="/">Cancel</Link>
        </ActionForm>
      </OfflinePreview>,
    ),
  );

describe("ActionForm", () => {
  it("wraps its children in a fieldset inside the form", () => {
    const root = render(false);
    expect(root.querySelector("form > fieldset button")?.text).toBe("Save");
  });

  it.each([
    [true, true],
    [false, false],
  ])("offline=%s: fieldset disabled=%s", (offline, disabled) => {
    expect(
      render(offline).querySelector("fieldset")?.hasAttribute("disabled"),
    ).toBe(disabled);
  });

  it("puts className on the fieldset, not the form", () => {
    const root = render(false, "layout");
    expect(root.querySelector("fieldset")?.classNames).toContain("layout");
    expect(root.querySelector("form")?.classNames).not.toContain("layout");
  });

  it("leaves links inside as links when offline", () => {
    const link = render(true).querySelector("fieldset a");
    expect(link?.getAttribute("href")).toBe("/");
    expect(link?.hasAttribute("disabled")).toBe(false);
  });
});

// Node has no CSS engine, so the look is pinned in the stylesheet itself (as
// app/globals.test.ts does for contrast). `.fieldset:disabled button` is
// (0,2,1), above the pages' single-class button rules (.option, .selected,
// .level, .current), so no !important is needed.
const css = readFileSync(
  new URL("./ActionForm.module.css", import.meta.url),
  "utf8",
);
const declarations = (selector: string) => {
  const start = css.indexOf(`${selector} {`);
  return start < 0 ? undefined : css.slice(start, css.indexOf("}", start));
};

describe("ActionForm disabled buttons", () => {
  it("take the rule fill and muted text, selected or current ones included", () => {
    const rule = declarations(".fieldset:disabled button");
    expect(rule).toMatch(/background:\s*var\(--rule\)/);
    expect(rule).toMatch(/color:\s*var\(--muted\)/);
  });

  it("keep a muted border on the pressed button, so the current choice stays readable", () => {
    expect(
      declarations('.fieldset:disabled button[aria-pressed="true"]'),
    ).toMatch(/border-color:\s*var\(--muted\)/);
  });

  it("keep aria-pressed on a disabled button", () => {
    const root = parse(
      renderToStaticMarkup(
        <OfflinePreview offline>
          <ActionForm action={async () => {}}>
            <button type="submit" aria-pressed="true">
              Dark
            </button>
          </ActionForm>
        </OfflinePreview>,
      ),
    );
    expect(root.querySelector("button")?.getAttribute("aria-pressed")).toBe(
      "true",
    );
  });
});
