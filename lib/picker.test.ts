import { describe, expect, it } from "vitest";
import { loadCurated } from "./curated-load";
import { missionAfterOrder, missionFromOrder, pickerView } from "./picker";
import { parseCurated } from "./curated";
import {
  fixtureData,
  fixtureRaw,
  groupMissions,
} from "./test-fixtures/curated";

const data = fixtureData();
const grouped = (() => {
  const raw = fixtureRaw();
  groupMissions(raw, "g1", ["m5", "m6"]);
  return parseCurated(raw);
})();
const real = loadCurated();

describe("pickerView, chapter step", () => {
  it("names no chapter on first run", () => {
    expect(pickerView(data, null, {})).toEqual({
      step: "chapter",
      chapters: [
        { order: 1, label: "Chapter 1", status: "ahead" },
        { order: 2, label: "Chapter 2", status: "ahead" },
      ],
    });
  });

  it.each([
    { current: null, statuses: ["ahead", "ahead"] },
    { current: "m1", statuses: ["current", "ahead"] },
    { current: "m4", statuses: ["current", "ahead"] },
    { current: "m5", statuses: ["done", "current"] },
    { current: "m8", statuses: ["done", "current"] },
  ])(
    "marks chapters done, here or ahead for current $current",
    ({ current, statuses }) => {
      const view = pickerView(data, current, {});
      expect(
        view.step === "chapter" && view.chapters.map((c) => c.status),
      ).toEqual(statuses);
    },
  );

  it.each([
    { current: "m4", labels: ["Chapter 1 · First Chapter", "Chapter 2"] },
    {
      current: "m5",
      labels: ["Chapter 1 · First Chapter", "Chapter 2 · Second Chapter"],
    },
  ])("names chapters only up to $current", ({ current, labels }) => {
    const view = pickerView(data, current, {});
    expect(
      view.step === "chapter" && view.chapters.map((c) => c.label),
    ).toEqual(labels);
  });

  it.each([{ chapter: 99 }, { chapter: 0 }, { chapter: -1 }, { chapter: 1.5 }])(
    "falls back to the chapter step for chapter $chapter",
    (sel) => {
      expect(pickerView(data, null, sel).step).toBe("chapter");
    },
  );
});

describe("pickerView, mission step", () => {
  it("lists the chapter's missions with number, global order and title", () => {
    expect(pickerView(data, null, { chapter: 2 })).toEqual({
      step: "mission",
      chapter: { order: 2, label: "Chapter 2" },
      missions: [
        {
          order: 5,
          number: 1,
          title: "Mission m5",
          selected: false,
          group: null,
          status: "ahead",
        },
        {
          order: 6,
          number: 2,
          title: "Mission m6",
          selected: false,
          group: null,
          status: "ahead",
        },
        {
          order: 7,
          number: 3,
          title: "Mission m7",
          selected: false,
          group: null,
          status: "ahead",
        },
        {
          order: 8,
          number: 4,
          title: "Mission m8",
          selected: false,
          group: null,
          status: "ahead",
        },
      ],
      selected: null,
    });
  });

  it.each([
    { current: null, statuses: ["ahead", "ahead", "ahead", "ahead"] },
    { current: "m4", statuses: ["ahead", "ahead", "ahead", "ahead"] },
    { current: "m5", statuses: ["current", "ahead", "ahead", "ahead"] },
    { current: "m7", statuses: ["done", "done", "current", "ahead"] },
  ])(
    "marks chapter 2's missions before, at and after current $current",
    ({ current, statuses }) => {
      const view = pickerView(data, current, { chapter: 2 });
      expect(
        view.step === "mission" && view.missions.map((m) => m.status),
      ).toEqual(statuses);
    },
  );

  it("marks a chapter's missions done once the current mission is in a later chapter", () => {
    const view = pickerView(data, "m6", { chapter: 1 });
    expect(
      view.step === "mission" && view.missions.map((m) => m.status),
    ).toEqual(["done", "done", "done", "done"]);
  });

  it.each([
    { current: null, mission: 6, status: "ahead" },
    { current: "m7", mission: 6, status: "done" },
    { current: "m7", mission: 7, status: "current" },
    { current: "m6", mission: 7, status: "ahead" },
  ])(
    "gives the selected mission $mission the status $status for current $current",
    ({ current, mission, status }) => {
      expect(pickerView(data, current, { chapter: 2, mission })).toMatchObject({
        selected: { order: mission, status },
      });
    },
  );

  it("marks where a parallel group's rows start and end, and shows no slug for it", () => {
    const view = pickerView(grouped, null, { chapter: 2 });
    expect(
      view.step === "mission" && view.missions.map((m) => m.group),
    ).toEqual([
      { first: true, last: false },
      { first: false, last: true },
      null,
      null,
    ]);
    const json = JSON.stringify(view);
    expect(json).not.toContain("g1");
    expect(json).not.toContain("parallel");
  });

  it("gives the selected mission's description, or null, and no row a description", () => {
    const described = pickerView(data, null, { chapter: 2, mission: 6 });
    expect(described).toMatchObject({
      selected: {
        order: 6,
        number: 2,
        title: "Mission m6",
        description: "A job in Region One.",
      },
    });
    const plain = pickerView(data, null, { chapter: 2, mission: 7 });
    expect(plain).toMatchObject({ selected: { order: 7, description: null } });
    for (const view of [described, plain]) {
      for (const row of view.step === "mission" ? view.missions : []) {
        expect(row).not.toHaveProperty("description");
      }
    }
  });

  it("shows no description until a mission is selected", () => {
    const json = JSON.stringify(pickerView(data, null, { chapter: 2 }));
    expect(json).not.toContain("A job in Region One.");
    expect(json).not.toContain("description");
  });

  it("says whether a main mission follows the selected one, and only the last has none", () => {
    for (const m of data.missions) {
      const view = pickerView(data, null, {
        chapter: data.chapters.findIndex((c) => c.slug === m.chapter) + 1,
        mission: m.order,
      });
      expect(view).toMatchObject({
        selected: { order: m.order, hasNext: m.order !== data.missions.length },
      });
    }
  });

  it("marks the selected mission and lists no other chapter's titles", () => {
    const view = pickerView(data, null, { chapter: 2, mission: 6 });
    expect(view).toMatchObject({
      step: "mission",
      selected: { order: 6, number: 2, title: "Mission m6" },
    });
    expect(view.step === "mission" && view.missions[1].selected).toBe(true);
    const json = JSON.stringify(view);
    for (const m of data.missions.filter(
      (m) => m.chapter !== "second-chapter",
    )) {
      expect(json).not.toContain(m.title);
    }
  });

  it("names the chosen chapter only when reached", () => {
    const reached = pickerView(data, "m6", { chapter: 2 });
    expect(reached).toMatchObject({
      chapter: { label: "Chapter 2 · Second Chapter" },
    });
    expect(pickerView(data, "m2", { chapter: 2 })).toMatchObject({
      chapter: { label: "Chapter 2" },
    });
  });

  it.each([
    { name: "outside the chapter", mission: 2 },
    { name: "past the end", mission: 99 },
    { name: "zero", mission: 0 },
    { name: "fractional", mission: 5.5 },
  ])("selects nothing for a mission number $name", ({ mission }) => {
    const view = pickerView(data, null, { chapter: 2, mission });
    expect(view).toMatchObject({ step: "mission", selected: null });
    const json = JSON.stringify(view);
    for (const m of data.missions.filter(
      (m) => m.chapter !== "second-chapter",
    )) {
      expect(json).not.toContain(m.title);
    }
  });
});

describe("pickerView leaks (real data)", () => {
  const titles = real.missions.map((m) => m.title);
  const slugs = [
    ...real.missions.map((m) => m.slug),
    ...real.chapters.map((c) => c.slug),
  ];

  it("names only the opened chapter's missions, whichever mission is selected", () => {
    for (const chapter of real.chapters) {
      const inChapter = real.missions.filter((m) => m.chapter === chapter.slug);
      for (const picked of [undefined, ...inChapter]) {
        const json = JSON.stringify(
          pickerView(real, null, {
            chapter: chapter.order,
            mission: picked?.order,
          }),
        );
        for (const m of real.missions) {
          if (m.chapter === chapter.slug) expect(json).toContain(m.title);
          else expect(json).not.toContain(m.title);
        }
        for (const slug of slugs) expect(json).not.toContain(slug);
        for (const c of real.chapters) expect(json).not.toContain(c.title);
        for (const o of real.optionalMissions) {
          expect(json).not.toContain(o.title);
        }
      }
    }
  });

  const descriptions = real.missions.flatMap((m) =>
    m.description === null ? [] : [m.description],
  );
  const groupSlugs = real.missions.flatMap((m) =>
    m.parallelGroup === null ? [] : [m.parallelGroup],
  );

  it("shows a description only for the selected mission of the opened chapter, once, and no group slug, whoever is current", () => {
    expect(descriptions.length).toBeGreaterThan(0);
    for (const current of [null, ...real.missions.map((m) => m.slug)]) {
      for (const chapter of real.chapters) {
        const inChapter = real.missions.filter(
          (m) => m.chapter === chapter.slug,
        );
        for (const picked of [undefined, ...inChapter]) {
          const json = JSON.stringify(
            pickerView(real, current, {
              chapter: chapter.order,
              mission: picked?.order,
            }),
          );
          for (const group of groupSlugs) expect(json).not.toContain(group);
          for (const d of descriptions) {
            const shown = json.split(JSON.stringify(d).slice(1, -1)).length - 1;
            expect(shown, d).toBe(d === picked?.description ? 1 : 0);
          }
        }
      }
    }
  });

  it("carries no slug or title of the next mission, even on a chapter's last mission", () => {
    expect(real.chapters.length).toBeGreaterThan(1);
    for (const chapter of real.chapters) {
      const inChapter = real.missions.filter((m) => m.chapter === chapter.slug);
      const last = inChapter[inChapter.length - 1];
      const next = real.missions.find((m) => m.order === last.order + 1);
      const view = pickerView(real, null, {
        chapter: chapter.order,
        mission: last.order,
      });
      expect(view).toMatchObject({ selected: { hasNext: next !== undefined } });
      if (!next) continue;
      const json = JSON.stringify(view);
      expect(json).not.toContain(next.title);
      expect(json).not.toContain(next.slug);
      if (next.description !== null)
        expect(json).not.toContain(next.description);
    }
  });

  it("shows no description for a mission outside the opened chapter", () => {
    for (const chapter of real.chapters) {
      for (const outside of real.missions.filter(
        (m) => m.chapter !== chapter.slug && m.description !== null,
      )) {
        const json = JSON.stringify(
          pickerView(real, null, {
            chapter: chapter.order,
            mission: outside.order,
          }),
        );
        expect(json).not.toContain(outside.description);
      }
    }
  });

  it("selects nothing and names nothing for a mission outside the opened chapter", () => {
    for (const chapter of real.chapters) {
      for (const outside of real.missions.filter(
        (m) => m.chapter !== chapter.slug,
      )) {
        const view = pickerView(real, null, {
          chapter: chapter.order,
          mission: outside.order,
        });
        expect(view).toMatchObject({ step: "mission", selected: null });
        expect(JSON.stringify(view)).not.toContain(outside.title);
      }
    }
  });

  it("names a chapter only when reached, whichever chapter is opened", () => {
    for (const current of real.missions) {
      const reached = real.chapters.find((c) => c.slug === current.chapter);
      for (const chapter of real.chapters) {
        const json = JSON.stringify(
          pickerView(real, current.slug, { chapter: chapter.order }),
        );
        for (const c of real.chapters) {
          if (c.order <= (reached?.order ?? 0)) continue;
          expect(json).not.toContain(c.title);
        }
        for (const o of real.optionalMissions) {
          expect(json).not.toContain(o.title);
        }
      }
    }
  });

  it("names no chapter on first run, and no slug at the chapter step", () => {
    const json = JSON.stringify(pickerView(real, null, {}));
    for (const c of real.chapters) expect(json).not.toContain(c.title);
    for (const title of titles) expect(json).not.toContain(title);
    for (const slug of slugs) expect(json).not.toContain(slug);
  });

  it("with a current mission names only chapters up to it", () => {
    const current = real.missions.find((m) => m.order === 40);
    if (!current) throw new Error("no mission 40");
    const reached = real.chapters.find((c) => c.slug === current.chapter);
    const json = JSON.stringify(pickerView(real, current.slug, {}));
    for (const c of real.chapters) {
      if (c.order <= (reached?.order ?? 0)) expect(json).toContain(c.title);
      else expect(json).not.toContain(c.title);
    }
  });
});

describe("missionFromOrder", () => {
  it.each([
    { raw: "1", slug: "m1" },
    { raw: "8", slug: "m8" },
  ])("maps order $raw to $slug", ({ raw, slug }) => {
    expect(missionFromOrder(data, raw)).toBe(slug);
  });

  it.each([
    { name: "letters", raw: "abc" },
    { name: "zero", raw: "0" },
    { name: "past the end", raw: "9" },
    { name: "negative", raw: "-1" },
    { name: "empty", raw: "" },
    { name: "missing", raw: null },
    { name: "fractional", raw: "3.5" },
    { name: "padded", raw: " 3" },
    { name: "an exponent", raw: "1e1" },
  ])("rejects $name", ({ raw }) => {
    expect(() => missionFromOrder(data, raw)).toThrow();
  });

  it("does not echo the input in its error", () => {
    expect(() => missionFromOrder(data, "tourist-trap")).toThrow(
      /^(?!.*tourist-trap)/,
    );
  });
});

describe("missionAfterOrder", () => {
  it.each([
    { name: "within a chapter", raw: "1", slug: "m2" },
    { name: "across a chapter boundary", raw: "4", slug: "m5" },
    { name: "to the last mission", raw: "7", slug: "m8" },
  ])("maps order $raw to the next mission, $name", ({ raw, slug }) => {
    expect(missionAfterOrder(data, raw)).toBe(slug);
  });

  it.each([
    { name: "the last mission", raw: "8" },
    { name: "letters", raw: "abc" },
    { name: "zero", raw: "0" },
    { name: "past the end", raw: "9" },
    { name: "negative", raw: "-1" },
    { name: "empty", raw: "" },
    { name: "missing", raw: null },
    { name: "fractional", raw: "3.5" },
    { name: "padded", raw: " 3" },
    { name: "an exponent", raw: "1e1" },
  ])("rejects $name", ({ raw }) => {
    expect(() => missionAfterOrder(data, raw)).toThrow();
  });

  it("does not echo the input in its error", () => {
    expect(() => missionAfterOrder(data, "tourist-trap")).toThrow(
      /^(?!.*tourist-trap)/,
    );
  });

  it("maps every real mission but the last to the one after it", () => {
    const last = real.missions[real.missions.length - 1];
    for (const m of real.missions) {
      if (m === last) {
        expect(() => missionAfterOrder(real, String(m.order))).toThrow();
      } else {
        expect(missionAfterOrder(real, String(m.order))).toBe(
          real.missions.find((n) => n.order === m.order + 1)?.slug,
        );
      }
    }
  });
});
