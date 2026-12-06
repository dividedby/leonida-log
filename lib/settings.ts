import { EDITIONS, type Edition } from "./curated";
import { THEMES, type Theme } from "./db/schema";
import type { Owns } from "./ownership";

const THEME_LABELS: Record<Theme, string> = {
  system: "System",
  light: "Light",
  dark: "Dark",
};

/** The FormData the theme buttons submit: `theme`. Null unless it's a known theme. */
export function parseTheme(formData: FormData): Theme | null {
  const theme = formData.get("theme");
  if (typeof theme !== "string") return null;
  return THEMES.find((t) => t === theme) ?? null;
}

/**
 * The `data-theme` value for the root element. `system` returns undefined so
 * the attribute is omitted and the OS preference applies (app/globals.css).
 */
export function themeAttribute(theme: Theme): "light" | "dark" | undefined {
  return theme === "system" ? undefined : theme;
}

export interface ThemeOption {
  value: Theme;
  label: string;
  selected: boolean;
}

export function settingsView(theme: Theme): ThemeOption[] {
  return THEMES.map((value) => ({
    value,
    label: THEME_LABELS[value],
    selected: value === theme,
  }));
}

const EDITION_LABELS: Record<Edition, string> = {
  ultimate: "Ultimate Edition",
  "gta-plus": "GTA+",
};

/**
 * The FormData an ownership button submits: `edition` and `owned` (`1` or `0`).
 * Null unless both are known values.
 */
export function parseOwnership(
  formData: FormData,
): { edition: Edition; owned: boolean } | null {
  const edition = formData.get("edition");
  const owned = formData.get("owned");
  if (typeof edition !== "string" || typeof owned !== "string") return null;
  const known = EDITIONS.find((e) => e === edition);
  if (known === undefined || (owned !== "1" && owned !== "0")) return null;
  return { edition: known, owned: owned === "1" };
}

export interface OwnershipRow {
  edition: Edition;
  label: string;
  owned: boolean;
}

export function ownershipView(owns: Owns): OwnershipRow[] {
  return EDITIONS.map((edition) => ({
    edition,
    label: EDITION_LABELS[edition],
    owned: owns[edition],
  }));
}
