"use server";

import { revalidatePath } from "next/cache";
import { parseCollectibleCountInput } from "@/lib/collections";
import { isSetComplete } from "@/lib/curated";
import { isSetCountable } from "@/lib/gates";
import { getCurated, getRepository } from "@/lib/server/data";

/**
 * Sets a collectible set's found count to the value a stepper button or the
 * number field posts. FormData: `id` and `found` (0 to the set's total). A
 * hidden, unknown or over-total request, a complete set (ADR 0023) and one
 * with no story position, gets the same error before any write (ADR 0016).
 * Errors are generic: they can reach the client.
 */
export async function setCollectibleCount(formData: FormData): Promise<void> {
  const input = parseCollectibleCountInput(formData);
  if (input === null) throw new Error("Invalid request");
  const repo = getRepository();
  const current = repo.getProgress().currentMission;
  const data = getCurated();
  if (current === null || !isSetCountable(data, input.id, current)) {
    throw new Error("Invalid request");
  }
  const set = data.collectibles.find((s) => s.id === input.id);
  // A complete set counts its ticked spots (ADR 0023): its stored count is
  // never written again.
  if (set === undefined || input.found > set.total || isSetComplete(set)) {
    throw new Error("Invalid request");
  }
  repo.setCollectibleCount(input.id, input.found);
  revalidatePath("/more/collections");
  revalidatePath("/more/collections/[id]", "page");
  revalidatePath("/more");
}
