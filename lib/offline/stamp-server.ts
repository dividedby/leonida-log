import "server-only";
import { createHash } from "node:crypto";
import type { Progress } from "../db/repository";

/**
 * The gate stamp (ADR 0013): `<rev>.<hash>`. `rev` is the first 12 characters
 * of APP_REVISION (`dev` when unset); `hash` is the first 32 hex characters of
 * SHA-256 over the revision, the current mission (empty when none) and the
 * spoiler mode, newline-separated. Read per request, never at build time.
 */
export function gateStamp({
  currentMission,
  spoilerMode,
}: Pick<Progress, "currentMission" | "spoilerMode">): string {
  const revision = process.env.APP_REVISION || "dev";
  const hash = createHash("sha256")
    .update(`${revision}\n${currentMission ?? ""}\n${spoilerMode}`)
    .digest("hex")
    .slice(0, 32);
  // Characters parseStamp rejects become "-" so the stamp always parses.
  const rev = revision.replace(/[^A-Za-z0-9._-]/g, "-").slice(0, 12);
  return `${rev}.${hash}`;
}
