// Shared with the service worker: no Node imports here (ADR 0013).

export interface Stamp {
  /** The build revision part, at most 12 characters. */
  rev: string;
  /** 32 lowercase hex characters. */
  hash: string;
  /** `<rev>.<hash>`, exactly as rendered. */
  raw: string;
}

const STAMP = /^([A-Za-z0-9._-]{1,12})\.([0-9a-f]{32})$/;

/** A revision as a stamp's `rev` part: characters STAMP rejects become "-", cut to 12. */
export function stampRev(revision: string): string {
  return revision.replace(/[^A-Za-z0-9._-]/g, "-").slice(0, 12);
}

// The first <html> tag, whose attributes may hold a quoted `>`.
const HTML_TAG = /<html(?=[\s/>])((?:[^>"']|"[^"]*"|'[^']*')*)>/i;
const ATTRIBUTE =
  /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

/**
 * The gate stamp a document carries on its `<html>` tag, or null when it has
 * none: missing, empty, malformed, on another element or repeated. Only the
 * first `<html>` tag counts, so a stamp in the body or in text is nothing.
 */
export function parseStamp(html: string): Stamp | null {
  const tag = HTML_TAG.exec(html);
  if (!tag) return null;

  let value: string | undefined;
  let seen = 0;
  for (const attr of tag[1].matchAll(ATTRIBUTE)) {
    if (attr[1].toLowerCase() !== "data-gate-stamp") continue;
    seen += 1;
    value = attr[2] ?? attr[3] ?? attr[4] ?? "";
  }
  if (seen !== 1 || value === undefined) return null;
  return readStamp(value);
}

/** A stamp from its `<rev>.<hash>` text, or null when malformed. */
export function readStamp(raw: string): Stamp | null {
  const match = STAMP.exec(raw);
  return match ? { rev: match[1], hash: match[2], raw } : null;
}

/** Equal stamps mean equal gate inputs. A missing stamp equals nothing. */
export function sameStamp(a: Stamp | null, b: Stamp | null): boolean {
  return a !== null && b !== null && a.raw === b.raw;
}

/** Whether both stamps come from the same build. */
export function sameRevision(a: Stamp | null, b: Stamp | null): boolean {
  return a !== null && b !== null && a.rev === b.rev;
}
