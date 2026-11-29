/**
 * What the 2026-11-29 research run (workflow wf_e672aab9-d45, issue #63) wrote
 * down for each trophy, keyed by trophy id: the two list researchers' one-line
 * summaries of the guides' descriptions and the synthesis table's wording. It
 * is the corpus for the near-copy rule (lib/trophy-text.ts): a requirement in
 * trophies.yaml must not share a run of words with its own lines. The lines are
 * the run's notes, not guide text pasted from a page, and live in a test
 * fixture only, never in rendered data.
 */
export const TROPHY_DESCRIPTION_LINES: Record<string, string[]> = {
  "vice-got-a-price": [
    "Earn every other trophy",
    "Earn all others",
    "earn every other trophy, all 54 of them",
  ],
  "just-like-paradise": [
    "Finish Gone Fishing",
    "finish the opening story mission",
  ],
  "paradise-lost": ["Finish Chapter 1", "Complete Chapter 1", "finish Ch1"],
  "tits-ass-drug-money": [
    "Finish Chapter 2",
    "Complete Chapter 2",
    "finish Ch2",
  ],
  "vice-city-baby": ["Finish Chapter 3", "Complete Chapter 3", "finish Ch3"],
  "top-of-the-world-ma": [
    "Finish Chapter 4",
    "Complete Chapter 4",
    "finish Ch4",
  ],
  "you-gotta-know-when-to-get-off": [
    "Finish the final mission",
    "final mission, either choice",
    "complete the final mission",
  ],
  trust: ["Breakfast Run", "story mission", "finish a named Ch2 story mission"],
  "break-the-bank": [
    "The Cartel Heist",
    "story mission",
    "finish a named Ch3 heist",
  ],
  "family-matters": [
    "Child's Play",
    "story mission",
    "finish a named Ch4 mission",
  ],
  dwnfall: ["Headliners", "story mission", "finish a named Ch4 mission"],
  "hi-jacked": ["VCIA Takedown", "story mission", "finish a named Ch4 heist"],
  "snow-storm": [
    "Operation Savage Glory",
    "story mission",
    "finish a named Ch5 mission",
  ],
  "a-long-road": [
    "100% completion",
    "Reach 100% completion (a 100-item checklist)",
    "full completion checklist",
  ],
  "cunning-stunts": ["250 stunts", "complete stunts", "stunt task"],
  "master-of-none": [
    "try all 9 activity types",
    "Try each of 9 activity types",
    "try every activity type",
  ],
  "the-shootist": [
    "gold in all 42 range challenges",
    "Gold medal on every shooting-range challenge (42 per VI Field Guide)",
    "gold on all range challenges",
  ],
  "top-fun": [
    "win drone race at all 14 spots",
    "Win a drone race at all 14 locations",
    "win drone race everywhere",
  ],
  "earn-cash-not-kudos": ["win 20 different races", "Win 20 different races"],
  "baited-my-tackle": [
    "beat Cal fishing",
    "Beat Cal's fishing challenge",
    "beat Cal's fishing challenge",
  ],
  "stick-fiddler": ["finish an arcade game", "Finish an arcade game"],
  "road-to-rehabilitation": [
    "Andy's last job",
    "Andy's final mission",
    "finish Andy's jobs",
    "finish Andy's job chain (Lucia)",
  ],
  "this-was-no-boat-accident": [
    "Kenton finale",
    "Kenton's final mission",
    "Kenton's finale",
    "finish Kenton's job chain",
  ],
  "the-lone-rider": [
    "Billy finale",
    "Billy's final mission",
    "Billy's finale",
    "finish Billy's job chain",
  ],
  "strangers-and-freaks": [
    "8 stranger strands",
    "complete stranger strands",
    "finish 8 stranger strands",
  ],
  "supply-and-demand": [
    "Randy's last job",
    "Randy's final mission",
    "finish Randy's jobs",
    "finish Randy's job chain",
  ],
  "spin-on-this-trophy": [
    "Tyrone finale",
    "Tyrone's final mission",
    "Tyrone's finale",
    "finish Tyrone's lab strand (Jason)",
  ],
  "positive-mental-attitude": [
    "all 18 meditation spots",
    "Meditate at every spot (18)",
    "meditate at every spot",
  ],
  "fair-game": [
    "hunt a unique animal for Bret",
    "Hunt a unique animal for Bret",
    "hunt Bret's unique animal",
  ],
  "dont-touch-my-deck": ["3 card sets", "complete card sets", "3 card sets"],
  "you-wainker": [
    "WAiNK 100 locations",
    "100 WAiNK locations",
    "find WAiNK locations",
  ],
  "one-last-thing": ["50 challenges", "complete challenges", "challenge task"],
  "hot-together": [
    "lose 4 stars with partner",
    "Lose a 4-star wanted level with your partner",
    "Lose a 4 star wanted level with your partner",
  ],
  "retail-therapy": [
    "3 shop robberies in a row, still wanted",
    "Rob 3 shops in a row with your partner while staying wanted",
    "rob three shops in a row with your partner without the wanted level dropping",
  ],
  "whip-it-good": ["discover 100 vehicles", "Discover 100 vehicles"],
  gunslinger: [
    "5 kills in one Combat Focus",
    "5 takedowns in one Combat Focus use",
    "kills in one Combat Focus",
  ],
  "catch-me-if-you-can": [
    "unscheduled departure at VCIA",
    "steal a departing plane",
    "Steal a passenger jet at VCIA",
    "steal a departing jet at VCIA",
  ],
  "challenging-tank": [
    "Rhino tank theft and combat",
    "Take a Mile Zero tank and fight soldiers",
    "take a Mile Zero tank and fight",
  ],
  sneakthief: [
    "undetected jewelry robbery",
    "Rob a jewelry store undetected",
    "Rob a jewelry store undetected",
  ],
  "maximum-withdrawal": [
    "5 bank vaults and escape",
    "Rob 5 bank vaults and escape",
    "rob bank vaults and escape",
  ],
  "a-classic-blitz-play": [
    "armored truck and escape",
    "Rob an armored truck and escape",
    "armored truck robbery and escape",
  ],
  "the-goodtime-state": [
    "unfog all 52 map parts",
    "Explore all 52 areas",
    "uncover all map areas",
  ],
  "pest-control": [
    "rob one illegal operation per gang (9)",
    "Rob one operation for each of 9 gangs",
    "rob one operation per gang",
  ],
  "in-the-beginning": [
    "cocktail at Ocean Beach",
    "Apple Martini at the Ocean View Rooftop Bar",
    "Cocktail at the Ocean Beach rooftop bar",
  ],
  "capital-offense": [
    "drive through showroom window",
    "Crash the blue Banshee out of the showroom",
    "crash a showroom car out",
  ],
  "lets-go-bowling": [
    "bowling-alley follow-through",
    "Take all 3 Kingpin Bowling valuables",
    "take all bowling-alley valuables",
  ],
  "personal-best": [
    "max Strength on both",
    "Max Strength on both characters",
    "max Strength on both characters",
  ],
  "actions-speak-louder": [
    "500 Criminal Profile actions",
    "500 criminal-profile choices",
    "Criminal Profile actions",
  ],
  "bad-luck-i-guess": [
    "re-rob Payday Loans as Lucia, flee on foot",
    "Rob the Payday Loans store again as Lucia, on foot",
    "re-rob Payday Loans as Lucia, flee on foot",
  ],
  "the-truth-is-out-there": [
    "UFO easter egg",
    "UFO/alien easter egg in Kelly County",
    "alien-event side task",
  ],
  "ten-pin": [
    "kick 10 peds from a bike in 60 s",
    "Kick 10 pedestrians off a bike within 60 seconds",
    "kick peds off a bike fast",
  ],
  "dime-on-the-dollar": ["launder $250k", "Launder $250,000", "launder money"],
  "treat-yo-self": [
    "spend $100k in shops",
    "Spend $100,000 in shops",
    "spend in shops",
  ],
  "little-boxes": [
    "buy all 8 garages",
    "Buy all 8 garages",
    "buy every garage",
  ],
  "on-the-spot": [
    "register 10 vehicles with Scooter Bros",
    "Register 10 vehicles with Scooter Bros",
    "register vehicles with Scooter Bros",
  ],
};
