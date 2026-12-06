"use server";

import { revalidatePath } from "next/cache";
import { UnknownRefError } from "@/lib/db/repository";
import { isPoiMarkable } from "@/lib/gates";
import { parsePoiFoundInput } from "@/lib/places";
import { getCurated, getRepository } from "@/lib/server/data";

/**
 * Marks a discovery POI found or not found, to the target state the ChecklistRow
 * checkbox posts. FormData: `id` and `checked` ("true" or "false"). A hidden,
 * unknown or service-kind id, a malformed request and one with no story
 * position all get the same error before any write (ADR 0018). Errors are
 * generic: they can reach the client.
 */
export async function setPoiFound(formData: FormData): Promise<void> {
  const input = parsePoiFoundInput(formData);
  if (input === null) throw new Error("Invalid request");
  const repo = getRepository();
  const current = repo.getProgress().currentMission;
  if (current === null || !isPoiMarkable(getCurated(), input.id, current)) {
    throw new Error("Invalid request");
  }
  try {
    repo.setPoiFound(input.id, input.found);
  } catch (error) {
    // The repository's own id check must not tell the client more than the
    // gate did; any other failure is a real fault and surfaces as one.
    if (error instanceof UnknownRefError) throw new Error("Invalid request");
    throw error;
  }
  revalidatePath("/more/places");
  revalidatePath("/more");
  // Search lists POIs with their found checkbox (ADR 0020).
  revalidatePath("/search");
  // The area sheets will count discovery POIs (plan step 4); revalidating now is harmless.
  revalidatePath("/map", "layout");
}
