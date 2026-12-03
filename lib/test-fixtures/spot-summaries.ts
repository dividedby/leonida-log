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
  "kenton-01": [
    "South of the wreck, beside a large anchor and a pile of barrels.",
  ],
  "kenton-02": [
    "Around the main mast, tangled in a fishing net and broken timber.",
  ],
  "kenton-03": [
    "North side of the hull, beside upright wreckage and exposed planks.",
  ],
  "kenton-04": [
    "North side, in debris beside the upright wreckage, a short swim from the Ivory Saint.",
  ],
  "kenton-05": ["At the stern, beside a barrel lying along the hull."],
  "kenton-06": ["At the bow, half-hidden in seaweed and rubble."],
  "kenton-07": [
    "Buried chest on the seabed just beside the stern.",
    "Dig it up with the metal detector and chest prompts.",
  ],
  "kenton-08": [
    "Inside the central opening of the hull, under broken timbers.",
  ],
  "kenton-09": [
    "On sand beside a wooden crate near the hull's central opening.",
  ],
  "kenton-10": [
    "Position conflicts: one reading puts it below a purple sea fan by broken timbers, the other near the ship's mast.",
  ],
  "kenton-11": [
    "Along the broken hull.",
    "Other reading: seabed past the southeastern side, by fallen metal railings.",
  ],
  "kenton-12": [
    "Buried chest near the reef edge, shaded by a coral-covered rock.",
    "Southern edge of the search circle; dig it up first.",
  ],
  "kenton-13": [
    "Cinco Torres wreck, off southeastern Key Lento, east of a small hooked island.",
    "Position (single guide): Buried in seagrass south of the wreck.",
  ],
  "kenton-14": [
    "Cinco Torres wreck, off southeastern Key Lento, east of a small hooked island.",
    "Position (single guide): On a coral-covered rock north of the wreck.",
  ],
  "kenton-15": [
    "Cinco Torres wreck, off southeastern Key Lento, east of a small hooked island.",
    "Position (single guide): In coral at the wreck's eastern end.",
  ],
  "kenton-16": [
    "Cinco Torres wreck, off southeastern Key Lento, east of a small hooked island.",
    "Position (single guide): Western side near the bow.",
  ],
  "kenton-17": [
    "Cinco Torres wreck, off southeastern Key Lento, east of a small hooked island.",
    "Position (single guide): In sand along the southern side.",
  ],
  "kenton-18": [
    "Cinco Torres wreck, off southeastern Key Lento, east of a small hooked island.",
    "Position (single guide): Southeast of the hull; In sand among scattered pottery.",
  ],
  "kenton-19": [
    "Lujuriosa wreck, off southeast Key Lento between the hooked island and the longer island to the south.",
    "Position (single guide): At the stern, southeastern end.",
  ],
  "kenton-20": [
    "Lujuriosa wreck, off southeast Key Lento between the hooked island and the longer island to the south.",
    "Position (single guide): Wedged among rocks around the bow.",
  ],
  "kenton-21": [
    "Lujuriosa wreck, off southeast Key Lento between the hooked island and the longer island to the south.",
    "Position (single guide): Northeast of the wreck; In a cluster of stones.",
  ],
  "kenton-22": [
    "Lujuriosa wreck, off southeast Key Lento between the hooked island and the longer island to the south.",
    "Position (single guide): North side near the forward mast.",
  ],
  "kenton-23": [
    "Lujuriosa wreck, off southeast Key Lento between the hooked island and the longer island to the south.",
    "Position (single guide): Among rocks on the south side toward the bow.",
  ],
  "kenton-24": [
    "Lujuriosa wreck, off southeast Key Lento between the hooked island and the longer island to the south.",
    "Position (single guide): Chest in coral northwest of the hull; Pull out and open.",
  ],
  "kenton-25": [
    "Santa Sierra wreck, the farthest one east of Key Lento, past Cinco Torres and Lujuriosa.",
    "Position (single guide): Southern end of the wreck, just west of the bow.",
  ],
  "kenton-26": [
    "Santa Sierra wreck, the farthest one east of Key Lento, past Cinco Torres and Lujuriosa.",
    "Position (single guide): West of the hull; In debris and a torn red sail.",
  ],
  "kenton-27": [
    "Santa Sierra wreck, the farthest one east of Key Lento, past Cinco Torres and Lujuriosa.",
    "Position (single guide): In the stern remains at the northern end.",
  ],
  "kenton-28": [
    "Santa Sierra wreck, the farthest one east of Key Lento, past Cinco Torres and Lujuriosa.",
    "Position (single guide): In sand northwest of the red sails.",
  ],
  "kenton-29": [
    "Santa Sierra wreck, the farthest one east of Key Lento, past Cinco Torres and Lujuriosa.",
    "Position (single guide): East of the wreck among rocks and coral.",
  ],
  "kenton-30": [
    "Santa Sierra wreck, the farthest one east of Key Lento, past Cinco Torres and Lujuriosa.",
    "Position (single guide): In sand north of the wreck; Beside a coral-covered rock.",
  ],
  "kenton-31": [
    "Belpoint Strait, off the southern tip of Belpoint, west of Bobcat Bight.",
    "Position (single guide): East of the search circle's centre; Beside two boxes and wreckage; Deep dive, no wreck.",
  ],
  "kenton-32": [
    "Belpoint Strait, off the southern tip of Belpoint, west of Bobcat Bight.",
    "Position (single guide): Near the channel's centre; Inside a barrel ringed by coral.",
  ],
  "kenton-33": [
    "Belpoint Strait, off the southern tip of Belpoint, west of Bobcat Bight.",
    "Position (single guide): Last pickup, farther south down the channel; Near a box marked with a starfish.",
  ],
  "kenton-34": [
    "Belpoint Strait, off the southern tip of Belpoint, west of Bobcat Bight.",
    "Position (single guide): Northwest of the search circle's centre; Near a purple plant beside wooden boxes.",
  ],
  "kenton-35": [
    "Belpoint Strait, off the southern tip of Belpoint, west of Bobcat Bight.",
    "Position (single guide): Across the channel from the Lover's Grail; In cages.",
  ],
  "kenton-36": [
    "Open water west of Bobcat Key.",
    "Position (single guide): East of the purple marker.",
  ],
  "kenton-37": [
    "Open water west of Bobcat Key.",
    "Position (single guide): Southeast of the marker near the search-area edge.",
  ],
  "kenton-38": [
    "Open water west of Bobcat Key.",
    "Position (single guide): West of the marker.",
  ],
  "kenton-39": [
    "Open water west of Bobcat Key.",
    "Position (single guide): Seabed south of the marker among a patch of flowers.",
  ],
  "kenton-40": [
    "Open water west of Bobcat Key.",
    "Position (single guide): In a rock crevice southwest of the marker.",
  ],
  "kenton-41": [
    "Open water west of Bobcat Key.",
    "Position (single guide): East of the marker toward the purple boundary.",
  ],
};
