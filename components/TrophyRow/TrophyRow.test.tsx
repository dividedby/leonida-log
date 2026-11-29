import { parse } from "node-html-parser";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OfflinePreview } from "@/lib/offline/store";
import { TrophyRow } from "./TrophyRow";

const render = (props: Partial<Parameters<typeof TrophyRow>[0]> = {}) =>
  parse(
    renderToStaticMarkup(
      <TrophyRow
        id="dont-touch-my-deck"
        name="Don't Touch My Deck"
        grade="Silver"
        requirement="Complete the card sets."
        checked={false}
        linked={null}
        href={null}
        {...props}
      />,
    ),
  );

describe("TrophyRow", () => {
  it("shows the name with the grade as a muted inline tag after a dot", () => {
    const label = render().querySelector("label");
    expect(label?.text).toContain("Don't Touch My Deck · Silver");
    expect(label?.innerHTML).toContain('<span aria-hidden="true">·</span>');
  });

  it("shows the requirement under the name, inside the label", () => {
    const text = render().querySelector("label")?.text ?? "";
    expect(text.indexOf("Silver")).toBeGreaterThan(-1);
    expect(text.indexOf("Complete the card sets.")).toBeGreaterThan(
      text.indexOf("Silver"),
    );
  });

  it("is a real checkbox that submits the trophy's id", () => {
    const root = render({ checked: true });
    const box = root.querySelector('input[type="checkbox"]');
    expect(box?.hasAttribute("checked")).toBe(true);
    expect(root.querySelector('input[name="id"]')?.getAttribute("value")).toBe(
      "dont-touch-my-deck",
    );
  });

  it("with no visible link shows no chip and no chevron", () => {
    const root = render();
    expect(root.text).not.toContain("linked done");
    expect(root.querySelector("a")).toBeNull();
  });

  it("with links shows the D of N chip and a details link outside the label", () => {
    const root = render({
      linked: { done: 1, total: 2 },
      href: "/more/trophies/dont-touch-my-deck",
    });
    expect(root.querySelector("label")?.text).toContain("1 of 2 linked done");
    const link = root.querySelector("a");
    expect(link?.getAttribute("href")).toBe(
      "/more/trophies/dont-touch-my-deck",
    );
    expect(link?.getAttribute("aria-label")).toBe(
      "Details: Don't Touch My Deck",
    );
    expect(root.querySelector("label")?.querySelector("a")).toBeNull();
  });
});

describe("TrophyRow offline", () => {
  const row = (offline: boolean) =>
    parse(
      renderToStaticMarkup(
        <OfflinePreview offline={offline}>
          <TrophyRow
            id="dont-touch-my-deck"
            name="Don't Touch My Deck"
            grade="Silver"
            requirement="Complete the card sets."
            checked={false}
            linked={{ done: 1, total: 2 }}
            href="/more/trophies/dont-touch-my-deck"
          />
        </OfflinePreview>,
      ),
    );

  it("disables the checkbox, keeps the text and the details link", () => {
    const root = row(true);
    expect(
      root.querySelector('input[type="checkbox"]')?.hasAttribute("disabled"),
    ).toBe(true);
    expect(root.querySelector("label")?.text).toBe(
      row(false).querySelector("label")?.text,
    );
    expect(root.querySelector("a")?.getAttribute("href")).toBe(
      "/more/trophies/dont-touch-my-deck",
    );
  });
});
