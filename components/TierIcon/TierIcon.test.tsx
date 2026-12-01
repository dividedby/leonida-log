import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TierIcon } from "./TierIcon";

const tiers = [1, 2, 3, 4, 5] as const;

describe("TierIcon", () => {
  it.each(tiers)(
    "tier %i is a decorative emoji with its own tint class",
    (tier) => {
      const markup = renderToStaticMarkup(<TierIcon tier={tier} />);
      expect(markup).toContain('aria-hidden="true"');
      expect(markup).toContain("\u{1F608}");
      expect(markup).not.toContain("<img");
      expect(markup).not.toContain("<svg");
      expect(markup).toMatch(new RegExp(`class="[^"]*t${tier}`));
    },
  );

  it("gives each tier a different class", () => {
    const classes = tiers.map(
      (t) =>
        /class="([^"]*)"/.exec(
          renderToStaticMarkup(<TierIcon tier={t} />),
        )?.[1],
    );
    expect(new Set(classes).size).toBe(5);
  });
});
