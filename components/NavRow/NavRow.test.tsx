import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NavRow } from "./NavRow";

const render = (badge: number) =>
  renderToStaticMarkup(
    <NavRow href="/map/stockyard" name="Stockyard" badge={badge} />,
  );

describe("NavRow", () => {
  it("links to the area's sheet", () => {
    expect(render(2)).toMatch(/^<a [^>]*href="\/map\/stockyard"/);
  });

  it("shows the count and announces it with the name", () => {
    const markup = render(2);
    expect(markup).toContain('aria-label="Stockyard, 2 to do"');
    expect(markup).toContain(">2<");
  });

  it("shows no badge and announces only the name when nothing is left", () => {
    const markup = render(0);
    expect(markup).toContain('aria-label="Stockyard"');
    expect(markup).not.toContain(">0<");
  });
});
