import { describe, expect, it } from "vitest";
import { THEMES } from "./db/schema";
import {
  ownershipView,
  parseOwnership,
  parseTheme,
  settingsView,
  themeAttribute,
} from "./settings";

function form(fields: Record<string, string | Blob>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, value);
  return fd;
}

describe("parseTheme", () => {
  it.each(THEMES)("accepts %s", (theme) => {
    expect(parseTheme(form({ theme }))).toBe(theme);
  });

  it.each([
    { name: "an unknown theme", value: "sepia" },
    { name: "a wrong-case theme", value: "Dark" },
    { name: "a blank theme", value: "" },
    { name: "a padded theme", value: " dark" },
    { name: "a file", value: new Blob(["dark"]) },
  ])("rejects $name", ({ value }) => {
    expect(parseTheme(form({ theme: value }))).toBeNull();
  });

  it("rejects a missing theme", () => {
    expect(parseTheme(new FormData())).toBeNull();
  });
});

describe("themeAttribute", () => {
  it.each([
    { theme: "light", attribute: "light" },
    { theme: "dark", attribute: "dark" },
    { theme: "system", attribute: undefined },
  ] as const)("$theme sets $attribute", ({ theme, attribute }) => {
    expect(themeAttribute(theme)).toBe(attribute);
  });
});

describe("settingsView", () => {
  it.each(THEMES)("flags only %s as selected", (theme) => {
    const options = settingsView(theme);
    expect(options.map((o) => o.value)).toEqual(["system", "light", "dark"]);
    expect(options.filter((o) => o.selected).map((o) => o.value)).toEqual([
      theme,
    ]);
  });

  it("labels the options", () => {
    expect(settingsView("system").map((o) => o.label)).toEqual([
      "System",
      "Light",
      "Dark",
    ]);
  });
});

describe("parseOwnership", () => {
  it.each([
    {
      edition: "ultimate",
      owned: "1",
      expected: { edition: "ultimate", owned: true },
    },
    {
      edition: "ultimate",
      owned: "0",
      expected: { edition: "ultimate", owned: false },
    },
    {
      edition: "gta-plus",
      owned: "1",
      expected: { edition: "gta-plus", owned: true },
    },
    {
      edition: "gta-plus",
      owned: "0",
      expected: { edition: "gta-plus", owned: false },
    },
  ])("accepts $edition owned=$owned", ({ edition, owned, expected }) => {
    expect(parseOwnership(form({ edition, owned }))).toEqual(expected);
  });

  it.each<{ name: string; fields: Record<string, string | Blob> }>([
    { name: "an unknown edition", fields: { edition: "deluxe", owned: "1" } },
    {
      name: "a wrong-case edition",
      fields: { edition: "Ultimate", owned: "1" },
    },
    {
      name: "an unknown owned value",
      fields: { edition: "ultimate", owned: "true" },
    },
    { name: "a blank owned value", fields: { edition: "ultimate", owned: "" } },
    { name: "a missing owned value", fields: { edition: "ultimate" } },
    { name: "a missing edition", fields: { owned: "1" } },
    { name: "a file", fields: { edition: new Blob(["ultimate"]), owned: "1" } },
  ])("rejects $name", ({ fields }) => {
    expect(parseOwnership(form(fields))).toBeNull();
  });
});

describe("ownershipView", () => {
  it("lists Ultimate Edition then GTA+ with the stored state", () => {
    expect(ownershipView({ ultimate: true, "gta-plus": false })).toEqual([
      { edition: "ultimate", label: "Ultimate Edition", owned: true },
      { edition: "gta-plus", label: "GTA+", owned: false },
    ]);
  });
});
