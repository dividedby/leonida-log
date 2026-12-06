import { parse, type HTMLElement } from "node-html-parser";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { CounterRowView } from "@/lib/collections";
import { CounterRow, targetsLine } from "./CounterRow";

const base: CounterRowView = {
  id: "card-sets",
  name: "Card sets",
  found: 5,
  total: 18,
  at100: false,
  completionTarget: null,
  trophy: null,
  ticks: { completion: null, trophy: null },
  complete: false,
  oldCount: null,
  href: null,
};

function render(
  row: Partial<CounterRowView> = {},
  showName?: boolean,
): HTMLElement {
  return parse(
    renderToStaticMarkup(
      <CounterRow {...base} {...row} showName={showName} action={vi.fn()} />,
    ),
  );
}

/** The hidden fields a button's form posts: the button sits in a form with them. */
function posted(button: HTMLElement | null | undefined) {
  const form = button?.parentNode;
  return {
    id: form?.querySelector('input[name="id"]')?.getAttribute("value"),
    found: form?.querySelector('input[name="found"]')?.getAttribute("value"),
  };
}

const byLabel = (root: HTMLElement, label: string) =>
  root
    .querySelectorAll("button")
    .find((b) => b.getAttribute("aria-label") === label);

describe("targetsLine", () => {
  it.each([
    { name: "neither", row: {}, line: null },
    {
      name: "a 100% target",
      row: { completionTarget: 15 },
      line: "100% at 15",
    },
    {
      name: "a trophy short of the total",
      row: { trophy: { name: "Don't Touch My Deck", target: 3 } },
      line: "Trophy at 3 · Don't Touch My Deck",
    },
    {
      name: "a trophy that needs every one",
      row: { trophy: { name: "Positive Mental Attitude", target: 18 } },
      line: "Trophy needs all · Positive Mental Attitude",
    },
    {
      name: "both, joined",
      row: {
        completionTarget: 15,
        trophy: { name: "You WAiNKer!", target: 10 },
      },
      line: "100% at 15 · Trophy at 10 · You WAiNKer!",
    },
  ])("reads $name", ({ row, line }) => {
    expect(targetsLine({ ...base, ...row })).toBe(line);
  });
});

describe("CounterRow", () => {
  it("shows the name, found of total and the targets line", () => {
    const text = render({
      completionTarget: 15,
      trophy: { name: "You WAiNKer!", target: 10 },
    }).text;
    expect(text).toContain("Card sets");
    expect(text).toContain("5 of 18");
    expect(text).toContain("100% at 15 · Trophy at 10 · You WAiNKer!");
  });

  it("shows no targets line for a set with neither target", () => {
    expect(render().text).not.toMatch(/100% at|Trophy/);
  });

  it.each([
    { found: 5, fewer: "4", more: "6" },
    { found: 1, fewer: "0", more: "2" },
    { found: 17, fewer: "16", more: "18" },
  ])(
    "posts the set id and the count one off $found, never a delta",
    ({ found, fewer, more }) => {
      const root = render({ found });
      expect(posted(byLabel(root, "One fewer Card sets"))).toEqual({
        id: "card-sets",
        found: fewer,
      });
      expect(posted(byLabel(root, "One more Card sets"))).toEqual({
        id: "card-sets",
        found: more,
      });
    },
  );

  it.each([
    { found: 0, label: "One fewer Card sets", posts: "0" },
    { found: 18, label: "One more Card sets", posts: "18" },
  ])(
    "disables the stepper at the bound and clamps what it posts ($label)",
    ({ found, label, posts }) => {
      const button = byLabel(render({ found }), label);
      expect(button?.hasAttribute("disabled")).toBe(true);
      expect(posted(button).found).toBe(posts);
    },
  );

  it("leaves both stepper buttons enabled between the bounds", () => {
    const root = render({ found: 5 });
    expect(byLabel(root, "One fewer Card sets")?.hasAttribute("disabled")).toBe(
      false,
    );
    expect(byLabel(root, "One more Card sets")?.hasAttribute("disabled")).toBe(
      false,
    );
  });

  it("opens a number field from the number, bounded 0 to the total", () => {
    const root = render({ found: 5 });
    const summary = root.querySelector("details > summary");
    expect(summary?.text).toBe("5");
    const field = root.querySelector('details input[name="found"]');
    expect(field?.getAttribute("type")).toBe("number");
    expect(field?.getAttribute("inputmode")).toBe("numeric");
    expect(field?.getAttribute("min")).toBe("0");
    expect(field?.getAttribute("max")).toBe("18");
    expect(field?.getAttribute("value")).toBe("5");
    expect(
      root.querySelector('details input[name="id"]')?.getAttribute("value"),
    ).toBe("card-sets");
    expect(root.querySelector("details button")?.text).toBe("Save");
  });

  it("names the set in every control", () => {
    const labels = render()
      .querySelectorAll("[aria-label]")
      .map((el) => el.getAttribute("aria-label"));
    expect(labels).toEqual(
      expect.arrayContaining([
        "One fewer Card sets",
        "One more Card sets",
        "Card sets, 5 of 18. Enter a number",
        "Card sets, number found",
        "Save Card sets",
      ]),
    );
  });

  it("puts a tick on the bar only where the view gives one", () => {
    const none = render().querySelectorAll("i");
    expect(none).toHaveLength(0);
    const both = render({ ticks: { completion: 9, trophy: 12 } });
    const ticks = both.querySelectorAll("i");
    expect(ticks.map((t) => t.getAttribute("title"))).toEqual([
      "100%",
      "Trophy",
    ]);
    expect(ticks.map((t) => t.getAttribute("style"))).toEqual([
      "left:50.0%",
      "left:66.7%",
    ]);
    expect(
      render({ ticks: { completion: null, trophy: 12 } })
        .querySelectorAll("i")
        .map((t) => t.getAttribute("title")),
    ).toEqual(["Trophy"]);
  });

  it("reports the count on the bar", () => {
    const bar = render({ found: 9 }).querySelector('[role="progressbar"]');
    expect(bar?.getAttribute("aria-valuenow")).toBe("9");
    expect(bar?.getAttribute("aria-valuemax")).toBe("18");
    expect(bar?.querySelector("div")?.getAttribute("style")).toBe(
      "width:50.0%",
    );
  });

  describe("a complete set (ADR 0023)", () => {
    it("shows a read-only count with the same bar and ticks, and no stepper or number field", () => {
      const root = render({
        complete: true,
        found: 9,
        ticks: { completion: 9, trophy: null },
      });
      expect(root.text).toContain("9 of 18 found");
      expect(root.querySelectorAll("button")).toHaveLength(0);
      expect(root.querySelectorAll("form")).toHaveLength(0);
      expect(root.querySelectorAll("details")).toHaveLength(0);
      expect(root.querySelectorAll("input")).toHaveLength(0);
      const bar = root.querySelector('[role="progressbar"]');
      expect(bar?.getAttribute("aria-valuenow")).toBe("9");
      expect(bar?.querySelectorAll("i")).toHaveLength(1);
    });

    it("keeps the targets line", () => {
      expect(render({ complete: true, completionTarget: 15 }).text).toContain(
        "100% at 15",
      );
    });
  });

  describe("a set counted in sections", () => {
    it("says its unit after the count, complete or not, and in the labels that state it", () => {
      const done = render({
        name: "Kenton sets",
        found: 0,
        total: 7,
        unit: "sets",
        complete: true,
      });
      expect(done.text).toContain("0 of 7 sets");
      expect(done.text).not.toContain("found");
      expect(
        done.querySelector('[role="progressbar"]')?.getAttribute("aria-label"),
      ).toBe("Kenton sets: 0 of 7 sets");
      const open = render({
        name: "Kenton sets",
        found: 2,
        total: 7,
        unit: "sets",
      });
      expect(open.text).toContain("2 of 7 sets");
      expect(open.querySelector("summary")?.getAttribute("aria-label")).toBe(
        "Kenton sets, 2 of 7 sets. Enter a number",
      );
    });

    it("says a set's own unit the same way", () => {
      const done = render({
        name: "Meditation spots",
        found: 3,
        total: 18,
        unit: "meditations",
        complete: true,
      });
      expect(done.text).toContain("3 of 18 meditations");
      expect(done.text).not.toContain("found");
      expect(
        done.querySelector('[role="progressbar"]')?.getAttribute("aria-label"),
      ).toBe("Meditation spots: 3 of 18 meditations");
    });

    it("leaves a spots set as it was", () => {
      expect(render({ complete: true }).text).toContain("5 of 18 found");
      expect(render().text).toContain("5 of 18");
      expect(render().text).not.toContain("18 sets");
    });
  });

  describe("on the set's own page (no name line)", () => {
    const targets = {
      completionTarget: 15,
      trophy: { name: "You WAiNKer!", target: 10 },
    };

    it("leaves the name and the count to the hero: a complete set is the bar and its targets", () => {
      const root = render(
        {
          ...targets,
          complete: true,
          found: 9,
          ticks: { completion: 9, trophy: 5 },
        },
        false,
      );
      expect(root.text).not.toContain("Card sets");
      expect(root.text).not.toContain("9 of 18");
      expect(root.text).toContain("100% at 15 · Trophy at 10 · You WAiNKer!");
      expect(root.querySelectorAll("button")).toHaveLength(0);
      const bar = root.querySelector('[role="progressbar"]');
      expect(bar?.getAttribute("aria-valuenow")).toBe("9");
      expect(bar?.querySelectorAll("i")).toHaveLength(2);
    });

    it("has no text at all for a complete set without targets, only the bar", () => {
      const root = render({ complete: true, found: 9 }, false);
      expect(root.text).toBe("");
      expect(root.querySelector('[role="progressbar"]')).not.toBeNull();
    });

    it("keeps a partial set's stepper and bar, still named for assistive tech", () => {
      const root = render({ found: 5 }, false);
      expect(root.text).not.toContain("Card sets");
      expect(root.text).not.toContain("5 of 18");
      expect(posted(byLabel(root, "One more Card sets"))).toEqual({
        id: "card-sets",
        found: "6",
      });
      expect(root.querySelector("details > summary")?.text).toBe("5");
      expect(
        root.querySelector('[role="progressbar"]')?.getAttribute("aria-label"),
      ).toBe("Card sets: 5 of 18");
    });

    it("is the full row by default", () => {
      expect(render({}, undefined).text).toContain("5 of 18");
      expect(render({}, true).text).toContain("Card sets");
    });
  });

  describe("a set with a page", () => {
    it("links the name to the page, for a partial and a complete set alike, and keeps the stepper on a partial one", () => {
      const partial = render({ href: "/more/collections/card-sets" });
      expect(partial.querySelector("a")?.getAttribute("href")).toBe(
        "/more/collections/card-sets",
      );
      expect(partial.querySelector("a")?.text).toBe("Card sets");
      expect(byLabel(partial, "One more Card sets")).toBeDefined();
      const complete = render({
        complete: true,
        href: "/more/collections/card-sets",
      });
      expect(complete.querySelector("a")?.getAttribute("href")).toBe(
        "/more/collections/card-sets",
      );
    });

    it("has no link without a page", () => {
      expect(render().querySelectorAll("a")).toHaveLength(0);
    });
  });
});
