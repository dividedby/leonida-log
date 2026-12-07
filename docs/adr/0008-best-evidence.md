# 8. Best evidence, never labelled

Date: 2026-11-26
Status: Accepted. Supersedes the "needs research" part of ADR 0003 and the Research chip in docs/design.md and docs/branding.md.

## Context

Until now an entry needed two independent sources, one explicit non-AI source, or first-hand video. Entries that fell short were left out, or kept with `verified: false` and shown with a "Research" chip. Seven research rounds later, many cutoffs and windows still have split or thin evidence. Leaving them out hides content the player can still lose. A chip doesn't help either: it can't tell the player what to do. The `unknown` value for `closes_at` was already ruled out.

## Decision

- Every entry ships with the current best-evidence value. The app never shows a confidence label, chip or "unconfirmed" wording.
- When evidence is split or thin, pick the value that can't hurt the player. Cutoffs (`closes_at`, `lost_at_mission`) take the earliest plausible mission. Visibility (`visible_after_mission`) takes the latest plausible mission. A wrong "do this soon" costs the player little. A wrong "you have time" loses them content.
- Strangers and Freaks: the PowerPyx Strangers and Freaks index says that, unless marked missable, a strand is still available after the story. That rule alone is enough for `closes_at: never` on unmarked strands.
- Timer missions may take a structural outer bound as `closes_at`: the latest main mission the timer cannot outlast, even when the exact expiry is unknown (the Ring the Bell! precedent).
- `closes_at: unknown` stays banned. Best evidence replaces it.
- Confidence lives in the data as background only: `verified` (kept) and an optional `evidence` on items and missions:

  ```yaml
  evidence:
    basis: safe-bound # two-sources | explicit-source | first-hand | best-guess | safe-bound
    note: Two guides give a later close; the earliest is kept. # optional
  ```

  `two-sources`, `explicit-source` and `first-hand` are the old proof rules. `best-guess` is the strongest single reading of thin evidence. `safe-bound` is a value chosen by the tie-break or a structural outer bound. `parseCurated` drops `verified` and `evidence`, so app code can't render them.

- Research re-runs weekly and updates values and `evidence` as sources firm up.

## Consequences

- Entries that were held back for lack of proof can now be added.
- Some values will be wrong in the safe direction: a few items close earlier than they really do, or show later than they could. Weekly research narrows them.
- The Research chip and the orange "needs research" meaning are gone. Orange stays the sun disc colour.
- Candidates (ADR 0003) are still never rendered raw. A candidate shows only after review promotes it to curated, now without a flag.

## Note (2026-11-28): VI Field Guide counts as an explicit source until proven otherwise

One VI Field Guide fact can carry a curated value on its own, as `explicit-source`, and its evidence note says "VI Field Guide only". If a named A source or first-hand play shows a fact that rests on it alone to be wrong, it drops to tier B and every entry that rests on it alone is re-checked. The rule and the first tests are in docs/sources.md ("VI Field Guide").

**Amendment (2026-12-07).** Owner ruling: VI Field Guide drops to tier B. Tier-A and first-hand sources contradicted it twice. Hey Arnold!: it says sparing Arnold changes nothing later; KeenGamer and Gamer Guides say $10,000 arrives later (gtabase, Shacknews and gta.wiki agree). Get Your Wheels: its Pay 'n' Spray completion route fails in first-hand play (r/GTAVI 1y3dyl8 and a second player). Round 9 also logged weaker conflicts: the eight S&F strands that count (three r/Trophies players report Dodos Rising counting), New Look and How Do I Look? left out of Chapter 2, Yago's strand "through Chapter 3", Shayna's opener, the seventh Kenton set, the 1010 Murals cutoff and the Ring the Bell! shirt and cap. The owner ruled this although no curated value rested on it alone in either trigger case. Entries that rest on it alone will be re-checked in a later pass; as tier B it can no longer carry a value alone (one tier A source or two tier B, docs/sources.md).

## Note (2026-12-03): rendered text never names a source

Rendered curated text states the best-evidence fact plainly. Real uncertainty the player needs reads as "can" or "may" in our own words ("the job can vanish from the map"), never as "X says" or "players report". Site and creator names live in `sources`, `evidence`, `verified` and YAML comments only, none of which the app renders. `sourceNameLeaks` (`lib/source-text.ts`, asserted against the real data in `lib/curated.data.test.ts`) flags any rendered text (item, optional and main mission, chapter, gate, area, training, POI, trophy, collectible, Romance and Criminal profile) that names a site from docs/sources.md or uses an attribution phrase such as "guides say" or "according to". Nuance an attribution carried goes into the entry's `evidence.note`.

## Note (2026-12-03): a spot's location and section may rest on one tier-A source plus one other non-AI guide

Owner ruling. A collectible spot's `location` and `section` (ADR 0023) may rest on one tier-A source plus one other non-AI guide, in place of the earlier bar of one tier-A source or two tier-B sources. Tier C sources and AI-written guides stay leads only. The spot's `evidence` note says which two it rests on, and the rule for rendered text (never naming a source) is unchanged. Where the tier-A guides give no landmark at all, a spot may take one that at least two other guides agree on, as `best-guess` (ADR 0023 amendment, last bullet).
