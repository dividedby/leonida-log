import "server-only";
import { cache } from "react";
import { getRepository } from "./data";

/**
 * The one progress read of a request. The root layout and every page take
 * progress from here and nowhere else, so the gate stamp in a document and
 * the gating of its body come from the same snapshot (ADR 0013).
 */
export const requestProgress = cache(() => getRepository().getProgress());
