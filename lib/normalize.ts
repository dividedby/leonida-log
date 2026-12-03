/**
 * Lowercase, accents removed, apostrophes dropped ("Dunk's" is "dunks", as
 * written) and every other run of non-letters and non-digits one space. Search
 * (ADR 0015) matches on it, and the alias rules (ADR 0020) judge an alias by
 * the same text, so what search can't tell apart, validation doesn't allow.
 */
export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
