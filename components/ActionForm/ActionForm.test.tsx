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
