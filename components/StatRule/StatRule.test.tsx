import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StatRule } from "./StatRule";

const render = (stat: string, line: string) =>
  renderToStaticMarkup(<StatRule stat={stat} line={line} />);

describe("StatRule", () => {
  it("bolds the stat once when the line opens with it", () => {
    const markup = render("Focus", "Focus rises from range challenges.");
    expect(markup).toContain("<b>Focus</b>");
    expect(markup.match(/Focus/g)).toHaveLength(1);
    expect(markup).toContain("rises from range challenges.");
  });

  it("bolds the stat and then shows the whole line when it doesn't open with it", () => {
    const markup = render("Focus", "Range challenges raise it.");
    expect(markup).toContain("<b>Focus</b>");
    expect(markup).toContain("Range challenges raise it.");
  });
});
