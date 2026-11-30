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

  it("shows a muted subtitle and reads it after the name", () => {
    const markup = renderToStaticMarkup(
      <NavRow
        href="/more/collections"
        name="Collections"
        badge={0}
        subtitle="2 of 6 sets at 100%"
      />,
    );
    expect(markup).toContain("<small");
    expect(markup).toContain(">2 of 6 sets at 100%<");
    expect(markup).toContain('aria-label="Collections, 2 of 6 sets at 100%"');
  });

  it("puts the subtitle between the name and the count in the label", () => {
    const markup = renderToStaticMarkup(
      <NavRow href="/x" name="Name" badge={3} subtitle="Note" />,
    );
    expect(markup).toContain('aria-label="Name, Note, 3 to do"');
  });
});
