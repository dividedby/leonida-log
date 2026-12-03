"use server";

import { revalidatePath } from "next/cache";
import { parseOwnership, parseTheme } from "@/lib/settings";
import { getRepository } from "@/lib/server/data";

/**
 * Saves the theme a settings button posts. FormData: `theme` (`system`,
 * `light` or `dark`). Anything else is rejected before any write. Errors are
 * generic: they can reach the client.
 */
export async function setTheme(formData: FormData): Promise<void> {
  const theme = parseTheme(formData);
  if (theme === null) throw new Error("Invalid request");
  getRepository().setTheme(theme);
  // The root layout reads the theme, so every page re-renders.
  revalidatePath("/", "layout");
}

/**
 * Saves an edition choice (ADR 0021). FormData: `edition` (`ultimate` or
 * `gta-plus`) and `owned` (`1` or `0`). Anything else is rejected before any
 * write. Errors are generic: they can reach the client.
 */
export async function setOwnership(formData: FormData): Promise<void> {
  const choice = parseOwnership(formData);
  if (choice === null) throw new Error("Invalid request");
  getRepository().setOwns(choice.edition, choice.owned);
  // Every screen reads the filtered curated data.
  revalidatePath("/", "layout");
}
