/**
 * What a research run wrote down for each collectible spot (ADR 0023), keyed by
 * spot id: its one-line summaries of the guides' entries for that spot. It is
 * the corpus for the near-copy rule (lib/spot-text.ts): a `location` in
 * collectibles.yaml must not be a near copy of its own lines. The lines are the
 * run's notes, not guide text pasted from a page, and live in a test fixture
 * only, never in rendered data. A spot with no entry here is not checked; each
 * data PR adds its spots' lines.
 */
export const SPOT_SUMMARY_LINES: Record<string, string[]> = {
  "underwater-01": [
    "Research facility on the seabed under a yellow platform, west of Mile Zero Air Station.",
    "Inside is a keypad safe holding a meteorite; the code is on the Burg Facility 5 computer.",
  ],
  "underwater-02": [
    "Shipwreck (galleon) in Mariana County waters around the Keys; no finer location in VIFG.",
  ],
  "underwater-03": [
    "Crashed private jet under the sea in Mariana County around the Keys.",
    "A meteorite is in the rear section.",
  ],
  "underwater-04": [
    "Artificial coral reef site in Mariana County around the Keys.",
  ],
  "underwater-05": [
    "Spanish-style wreck south of Key Lento and Abismo Key.",
    "Kenton treasure wreck off Key Lento; counts toward the 33 and has treasure (doubloons) to collect with the metal detector.",
    "Five treasures.",
  ],
  "underwater-06": [
    "Wreck south of Key Lento (KeenGamer: southeast of the southern tip).",
    "Kenton treasure wreck off Key Lento; counts toward the 33 and has treasure (doubloons) to collect with the metal detector.",
    "Seven treasures.",
  ],
  "underwater-07": ["Sunken fishing vessel in Mariana County around the Keys."],
  "underwater-08": [
    "Wreck southeast of Key Lento, near a group of green islands (KeenGamer: southwest of the small hooked island).",
    "Kenton treasure wreck off Key Lento; counts toward the 33 and has treasure (doubloons) to collect with the metal detector.",
    "Six treasures.",
  ],
  "underwater-09": [
    "Wreck off the southeast coast of Key Lento near the green islands (KeenGamer: just east of the small hooked island).",
    "Kenton treasure wreck off Key Lento; counts toward the 33 and has treasure (doubloons) to collect with the metal detector.",
    "Six treasures.",
  ],
  "underwater-10": [
    "Submarine wreck on the seabed in Mariana County waters near Key Lento.",
    "Burg Facility 5 lies east of it, so it is west of that facility.",
  ],
  "underwater-11": [
    "Farthest-east Kenton wreck, east of Key Lento in open water, past Cinco Torres and Lujuriosa.",
    "Kenton treasure wreck off Key Lento; counts toward the 33 and has treasure (doubloons) to collect with the metal detector.",
    "Six treasures.",
  ],
  "underwater-12": [
    "Seabed research facility under a yellow platform, east of Key Lento near Kenton's shop and east of the Wrecked Submarine.",
    "Scuba gear needed; entry is through a small opening under the BURG sign.",
    "Its computer gives the safe code for Facility 1; a meteorite lies beside it.",
  ],
  "underwater-13": ["Passenger jet wreck in Mariana County around the Keys."],
  "underwater-14": ["Shipwreck in Mariana County around the Keys."],
  "underwater-15": ["Fishing boat wreck in Mariana County around the Keys."],
  "underwater-16": [
    "Freighter (cargo ship) wreck in Mariana County around the Keys.",
  ],
  "underwater-17": ["Helicopter wreck in Mariana County around the Keys."],
  "underwater-18": ["Sailing ship wreck in Mariana County around the Keys."],
  "underwater-19": ["Yacht wreck in Mariana County around the Keys."],
  "underwater-20": ["Sailboat wreck in Mariana County around the Keys."],
  "underwater-21": ["Fighter plane wreck in Mariana County around the Keys."],
  "underwater-22": [
    "Kenton wreck east of Key Lento, past the small island northeast of Kenton's shop.",
    "Found during the Island Dreams mission; cleared by collecting its 10 doubloons.",
    "Not one of Kenton's seven sets, but counts toward the 33.",
  ],
  "underwater-23": [
    "Sunken hotel structure in Mariana County around the Keys.",
  ],
  "underwater-24": [
    "Artificial reef made of trolley cars in Mariana County around the Keys.",
  ],
  "underwater-25": [
    "Seabed research facility under a yellow platform, north of Mile Zero Air Station.",
    "A meteorite sits on a table inside.",
  ],
  "underwater-26": [
    "Giant animal remains on the seabed in Mariana County; named for Leonida Bay.",
  ],
  "underwater-27": [
    "Giant animal remains on the seabed in Mariana County, named for Bobcat Key.",
  ],
  "underwater-28": ["Huge animal skeleton on the seabed in Mariana County."],
  "underwater-29": [
    "Giant animal remains on the seabed in Mariana County, named for Capri Sound.",
  ],
  "underwater-30": [
    "Seabed research facility deep in the sea off the Kelly County coast, west of Wild Hog Point.",
  ],
  "underwater-31": [
    "Underwater circular sculpture off the Port Gellhorn coast, Kelly County.",
  ],
  "underwater-32": [
    "Steel tentacles wrapped around a broken ship on the seabed, southeast of Gloriana Key, Vice-Dale County.",
  ],
  "underwater-33": [
    "Seabed research facility at the far eastern edge of the map, east of Little Hardin Island, off the Leonard County coast.",
    "A computer inside hints at other Burg facilities elsewhere (gtabase lead).",
  ],
};
