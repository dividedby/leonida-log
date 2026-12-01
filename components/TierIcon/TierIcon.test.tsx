import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TierIcon } from "./TierIcon";

describe("TierIcon", () => {
  it.each([1, 2, 3, 4, 5] as const)(
    "tier %i is a decorative emoji, never an image",
    (tier) => {
      const markup = renderToStaticMarkup(<TierIcon tier={tier} />);
      expect(markup).toContain('aria-hidden="true"');
      expect(markup).toContain("\u{1F608}");
      expect(markup).not.toContain("<img");
      expect(markup).not.toContain("<svg");
    },
  );
});
