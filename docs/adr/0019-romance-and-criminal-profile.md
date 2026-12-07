# 19. Romance and Criminal profile: two guidance screens under More, nothing stored

Date: 2026-11-30
Status: Accepted. Extends [ADR 0002](0002-spoiler-gating-by-current-mission.md) and [ADR 0003](0003-curated-in-repo-scraped-on-server.md): see Extends. Replaces the "Research in progress" rows and the research-first note in docs/design.md.

## Context

More has carried two rows since v1, Romance and Criminal profile, that read "Research in progress". `data/curated` held nothing for either, and the relationship facts under docs/design.md Open questions were later-story spoilers, so nothing rendered. The research-first rule stayed: a screen shows nothing until a curated file with `visible_after_mission` on every entry, zod validation and leak tests backs it.

Research now covers both. The owner settled the design in a grilling round on 2026-11-30.

- **Relationship meter.** KeenGamer (A), VGC (B), gtabase (B) and gta.wiki (B) describe a four-level meter between Jason and Lucia, what raises it and what lowers it. PowerPyx (A) describes a talk in Starting From Zero.
- **Criminal profile.** PowerPyx (A) describes five tiers per character, what moves each and what each does in play.

The sources split on a breakup, and the split reconciles. docs/design.md said the romance could end for good through one story choice. The verified item `relationship-before-sunset` (data/curated/items/sunset.yaml, two sources: IGN's and PowerPyx's Starting From Zero pages) gives the talk right after Sunset: at level 3 or 4 no breakup option comes up, at level 2 you can refuse it, at level 1 Lucia raises it and a timeout agrees, and a breakup is permanent. KeenGamer (A), gta.wiki (B) and VGC (B) say the couple can't split for good. They mean Jason and Lucia always stay criminal partners, so the claims don't conflict: the romance can end, the partnership can't. VGC (B) also says neglect costs one ending, and gtabase (B) says Hot Together is needed for the best ending. gtabase is a PowerPyx chain member (docs/sources.md row 1a), so it never counts as a second source beside PowerPyx. IGN is the one source that calls the state "Breakdown"; the app doesn't use the word.

## Decision

- **Two screens, both guidance only.** Romance is a full screen under More. Criminal profile is a thin one. Each replaces its "Research in progress" row with a NavRow. The app stores nothing for either: no table, no migration, no counter. The level and the tier live in the game's own menus, and the player reads them there.
- **Gate.** Both screens' entries carry `visible_after_mission`, and the gate is Coming Home, the first main mission, by owner ruling. Which mission first shows the meter or the profile in play is unconfirmed (an open question, plans/v7.md). Before Coming Home (the main missions before it exist, so there is a story position but nothing to show) neither More row appears, and visiting either screen redirects to /more; with no story position at all the screens redirect to /onboarding like the others. A More row appears only when its screen has something to show.
- **Romance screen content:**
  - **Level ladder:** 1 Running on Empty, 2 shown as "Level 2", 3 Crazy in Love, 4 Hot Together. Level 2's name is disputed: Partners In Crime (IGN, VGC, Polygon, GamesRadar, Eurogamer, gta.wiki and PlayDay) against Not So Hot (KeenGamer, gtabase and Insider Gaming); the evidence note on `relationship-before-sunset` records the split. The app prints "Level 2", and both names go in the entry's `evidence`, which is background only (ADR 0008).
  - **What raises it:** hand-holding, kisses, gifts, texts and calls, shared robberies, and activities such as the gym, minigolf and parachuting. **What lowers it:** ignoring calls or texts, long separations, abandoning or hitting the partner, and choices the partner dislikes. Sources: KeenGamer (A), VGC (B), gtabase (B). The neglect rate is unsettled, so the app states none.
  - **Relationship rows:** existing checklist rows that move the meter show as gated ChecklistRows. They are selected by a new optional `romance: true` flag on the entry, not by category or id lists. The flag is allowed on items and on optional missions. The two relationship warnings carry it: `relationship-building` (Coming Home, lost at Tourist Trap) and `relationship-before-sunset` (Ocean Beach, lost at Sunset). The five Coming Home errands (`get-lucias-clothes`, `pick-up-groceries`, `buy-flowers`, `get-the-chop` and `house-repairs` if it fits), `buy-lucia-a-necklace` and `balcony-meditation` are candidates. Step 2 sets the flag only where the sources and each entry's evidence show it moves the meter. The errands and the necklace are optional missions, so they render as derived rows.
  - **Stakes block:** visible from Ocean Beach, matching `relationship-before-sunset`, and gone once Sunset is reached (`lost_at_mission: sunset`, like the row). It carries a required `before_gate: sunset`, the first gate at or after its `visible_after_mission`, and its badge reads "Before Sunset". It states the breakup risk as that item does: right after Sunset the talk comes, be at level 3 or above, because a breakup is permanent, and the partners stay criminal partners either way. It may add "neglect can also lock you out of one ending" as a risk, with no source named in the app (ADR 0008 note, 2026-12-03; the line rests on VGC alone, recorded in the entry's `evidence`). It names no mission that is hidden at its gate except its own `before_gate`, the same exemption an item has (ADR 0002). Which ending a low meter costs and the neglect rate stay open, so the block names no ending and states no rate.
- **Criminal profile screen content:**
  - **Five tiers, separate per character:** Professional, Hardened, Violent, Psycho and Irredeemable. Jason and Lucia each have their own.
  - **What moves each:** stealth, no kills and destroying evidence lead to Professional. Incapacitating without killing leads to Hardened. Killing leads to Violent. Mass killing and killing animals lead to Psycho. Irredeemable is permanent (PowerPyx).
  - **Gameplay effects:** which actions raise max Focus, by tier. At Psycho the police may shoot on sight and at Irredeemable they will; neither allows surrender (PowerPyx's wording).
  - **No ending requirements.** Which ending needs which tier is a spoiler and unconfirmed, so the screen carries none.
  - Source: PowerPyx (A), https://www.powerpyx.com/gta-6-criminal-profile-explained/. One tier A source meets the bar (below).
- **Data.** Curated YAML, one file per screen (`romance.yaml` and `criminal-profile.yaml`; file names are fixed in step 2). Every entry has `visible_after_mission`, `sources[]` (at least one; each fact on one tier A or two tier B sources, as ADR 0018) and a required `evidence` note, stripped on load (ADR 0008), as `pois.yaml` has. Zod `strictObject` schemas. Cross-file validation: known missions in order, and ids unique across the existing id space where an entry has an id. The text rules (no later mission title, chapter name, area name or hidden trophy name, and no hidden item title) cover every renderable string at the entry's gate. Leak tests run every mission as the current one on the real data and a fixture, as for POIs.
- **Not searchable in v7.** Search stays over items, opened optional missions and reached areas (ADR 0015). The no-oracle fixture gains these entries' text as leak queries, so adding them to search later starts from tests that already cover them.
- **Release.** v7 ships as release 0.6.0 with the merged PR #124 (the ChecklistRow cleanup).
- **Design first.** Both screens, the late stakes block, the profile tiers per character and the More rows are mocked in the design reference (light and dark at 375px) and picked by the owner before any UI build, as in v6. Component names follow the reference.
- **Other ADRs:** ADR 0008 (best evidence: no confidence labels, the unverified ending risk in the stakes block), ADR 0003 (curated text only).

### Considered and rejected

- **A stored level or tier.** A counter or stepper for the meter or the profile, as Stats and Collections have. Rejected: the game shows both in its own menus, the meter moves with every call and text so a hand-kept number would go stale, and nothing here needs a table or a migration.
- **Dropping the breakup framing, with a new "Keep the relationship at 3 of 4 or above" item.** The grilling round first ruled this: it read KeenGamer (A), gta.wiki (B) and VGC (B) saying the couple can't split for good as a conflict with the old Breakdown text, treated PowerPyx (A) as the one source for a split, and had no IGN page (blocked). Reversed the same day. The verified item `relationship-before-sunset` already states the talk and the permanent breakup from IGN's and PowerPyx's Starting From Zero pages, and the "can't split for good" sources mean the partners stay criminal partners, so the claims reconcile. The existing verified data settles it: the breakup account stays, there is no new item, and `relationship-building` and `relationship-before-sunset` are the warnings. "Breakdown" survives only as IGN's term, marked single-source in docs/design.md.
- **Ending requirements on the profile.** Showing which tier an ending needs. Rejected: a spoiler, and unconfirmed.
- **Search over either screen.** Rejected for v7 (ADR 0015 is unchanged). Later.
- **A hand-kept id list for the relationship items.** Rejected for the `romance: true` flag, which sits on the data and is checked by validation.
- **Picking a name for level 2.** Not So Hot (KeenGamer, gtabase and Insider Gaming) or Partners In Crime (IGN, VGC, Polygon, GamesRadar, Eurogamer, gta.wiki and PlayDay). Rejected by the owner's ruling: the sources split, with an A source on each side, and the verified item `relationship-before-sunset` already gives numbers only. The screen shows "Level 2" until the name is settled in-game.

## Amendment (2026-12-07): level 2 is named

Owner ruling. Level 2 is "Partners in Crime": first-hand players in two threads name it (r/GTAVI 1y2yiw9, r/GTA6 1ya2a2t) and IGN, VGC, Polygon, GamesRadar and Eurogamer agree. Not So Hot (KeenGamer, gtabase, Insider Gaming) is the minority label and stays in `evidence`. This replaces the "Level 2" fallback and the rejected "Picking a name for level 2" alternative above: `name` is required on all four levels (`lib/curated.ts`), the screen prints it, and the schema no longer rejects a name on level 2. The original text above is left as written.

## Extends

- **ADR 0002:** gating now covers two more curated files on `visible_after_mission`, with a stakes block that has its own later gate (Ocean Beach) and closes at Sunset, the text rules extended to their text, and leak tests on every mission.
- **ADR 0003:** the Relationship and Criminal profile facts move from docs/design.md Open questions to curated YAML, under the same rule that curated data is the source of truth and scraped text is never shown raw.

## Consequences

- Two more curated files to research and keep current. Both are thin by design. The weekly research task refreshes them.
- No DB change. A rollback is safe.
- A new optional `romance` flag on items and optional missions. A schema change to `lib/curated.ts`, `strictObject` and the loader, so the data PR is test-first.
- The stakes block gates from Ocean Beach to Sunset, like `relationship-before-sunset`, and may carry one unverified line about an ending. It names no mission hidden at its gate except its own `before_gate`, and no specific ending. A wrong gate here would be a leak, so a leak test pins it on every mission.
- docs/design.md "Relationship" keeps the breakup account and adds the criminal-partners reconciliation. `relationship-building` and `relationship-before-sunset` stay as they are and gain `romance: true`; no item is added and no existing item is reworked.
- Which ending a low meter costs, whether the stakes block is right at all, the post-credits lock and which endings need which tier stay open. Research may change the block.
- Pins, search and any stored level are left for later.
- Build PRs follow this one (plan in [plans/v7.md](../plans/v7.md)).
