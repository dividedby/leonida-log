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
    "Yellow platform sticking out of the water.",
    "dive under it and enter by the hatch beside the Do Not Enter sign.",
  ],
  "underwater-02": [
    "Shipwreck (galleon) in Mariana County waters around the Keys; no finer location in VIFG.",
    "Far south of Abismo Key, about 40 m deep (allthings).",
    "offshore of Abismo's southern coast, SW of a pair of small islets, upright masts and broken hull (GTA6 Ops).",
    "Gfinity says far south of Mile Zero along the southern map edge.",
  ],
  "underwater-03": [
    "Crashed private jet under the sea in Mariana County around the Keys.",
    "A meteorite is in the rear section.",
    "About 25 m deep off Abismo Key (allthings, gta6map.io).",
    "GTA6 Ops: southeast of Mile Zero, off a narrow island to the east, broken fuselage with exposed ribs.",
    "Gfinity: southwest of Mile Zero.",
  ],
  "underwater-04": [
    "Artificial coral reef site in Mariana County around the Keys.",
    "About 10 m deep, off Abismo Key (allthings, gta6map.io).",
    "rows of upright branching coral frames, south of the eastern end of the narrow island east of Mile Zero (GTA6 Ops).",
    "south of Mile Zero and east of the Wrecked Galleon (Gfinity).",
  ],
  "underwater-05": [
    "Spanish-style wreck south of Key Lento and Abismo Key.",
    "Kenton treasure wreck off Key Lento; counts toward the 33 and has treasure (doubloons) to collect with the metal detector.",
    "Five treasures.",
    "South of Key Lento and Abismo Key in the Leonida Straits.",
    "opening in the middle of the hull and a purple sea fan nearby (GTA6 Ops).",
  ],
  "underwater-06": [
    "Wreck south of Key Lento (KeenGamer: southeast of the southern tip).",
    "Kenton treasure wreck off Key Lento; counts toward the 33 and has treasure (doubloons) to collect with the metal detector.",
    "Seven treasures.",
    "Offshore south of Key Lento.",
    "nets, barrels and broken timber around the hull.",
  ],
  "underwater-07": [
    "Sunken fishing vessel in Mariana County around the Keys.",
    "Offshore southeast of southern Key Lento, east of a long narrow islet, submerged hull with upright spars (GTA6 Ops).",
    "Gfinity: south of Key Lento between the Kenton wrecks.",
    "allthings: ~55 m deep.",
  ],
  "underwater-08": [
    "Wreck southeast of Key Lento, near a group of green islands (KeenGamer: southwest of the small hooked island).",
    "Kenton treasure wreck off Key Lento; counts toward the 33 and has treasure (doubloons) to collect with the metal detector.",
    "Six treasures.",
    "Southeast of Key Lento near the group of green islets.",
    "hull ribs and coral.",
    "separate dive marker from Cinco Torres.",
  ],
  "underwater-09": [
    "Wreck off the southeast coast of Key Lento near the green islands (KeenGamer: just east of the small hooked island).",
    "Kenton treasure wreck off Key Lento; counts toward the 33 and has treasure (doubloons) to collect with the metal detector.",
    "Six treasures.",
    "Off Key Lento's southeast coast by the green islets.",
    "upright wooden ribs and a reef edge.",
  ],
  "underwater-10": [
    "Submarine wreck on the seabed in Mariana County waters near Key Lento.",
    "Burg Facility 5 lies east of it, so it is west of that facility.",
    "Southeast of southern Key Lento beyond a chain of small islands, deep offshore, long curved hull among seabed vegetation.",
    "about 45 m deep (allthings).",
    "VIFG: Burg Facility 5 lies east of it.",
  ],
  "underwater-11": [
    "Farthest-east Kenton wreck, east of Key Lento in open water, past Cinco Torres and Lujuriosa.",
    "Kenton treasure wreck off Key Lento; counts toward the 33 and has treasure (doubloons) to collect with the metal detector.",
    "Six treasures.",
    "Open water east of Key Lento following the eastern dive marker.",
    "broken hull and sail, a large coral-ringed rock to the north.",
  ],
  "underwater-12": [
    "Seabed research facility under a yellow platform, east of Key Lento near Kenton's shop and east of the Wrecked Submarine.",
    "Scuba gear needed; entry is through a small opening under the BURG sign.",
    "Its computer gives the safe code for Facility 1; a meteorite lies beside it.",
    "Yellow platform above.",
    "facility on the very deep seabed east of Key Lento, not far from Kenton's shop.",
    "scuba required.",
    "hatch by the Do Not Enter sign.",
  ],
  "underwater-13": [
    "Passenger jet wreck in Mariana County around the Keys.",
    "East-southeast of Key Lento beyond the islets off its eastern coast, deep water, wing, fuselage and upright tail visible.",
    "about 35 m (allthings).",
  ],
  "underwater-14": [
    "Shipwreck in Mariana County around the Keys.",
    "East of a pair of small islets off central Key Lento, dark hull with upright structure.",
    "about 45 m (allthings).",
    "a meteorite fragment lies below (gtabase).",
  ],
  "underwater-15": [
    "Fishing boat wreck in Mariana County around the Keys.",
    "East of the same islet pair as the Old Shipwreck, northwest of it.",
    "small hull.",
    "about 50 m (allthings).",
  ],
  "underwater-16": [
    "Freighter (cargo ship) wreck in Mariana County around the Keys.",
    "Large hull beside a sloping seabed, southeast of the southern tip of a long narrow islet off northern Key Lento.",
    "east of Key Lento in the Leonida Straits.",
    "deepest at about 65 m (allthings).",
  ],
  "underwater-17": [
    "Helicopter wreck in Mariana County around the Keys.",
    "East-southeast of the long islet's southern tip, near the Freighter Wreck.",
    "broken helicopter and tail.",
    "about 15 m (allthings).",
  ],
  "underwater-18": [
    "Sailing ship wreck in Mariana County around the Keys.",
    "East of northern Key Lento, farther east than the yacht, in the Leonida Straits.",
    "about 35 m (allthings).",
  ],
  "underwater-19": [
    "Yacht wreck in Mariana County around the Keys.",
    "East of the long islet, a little north of the helicopter.",
    "off the southern Vice-Dale coast (Gfinity).",
    "about 20 m (allthings).",
  ],
  "underwater-20": [
    "Sailboat wreck in Mariana County around the Keys.",
    "Northeast of the long islet and southeast of a shorter northern islet, east of northern Key Lento near the southern Vice-Dale border.",
    "about 10 m (allthings).",
  ],
  "underwater-21": [
    "Fighter plane wreck in Mariana County around the Keys.",
    "Northeast of Key Lento, southeast of a smaller northern islet, poor visibility at night.",
    "about 15 m (allthings).",
  ],
  "underwater-22": [
    "Kenton wreck east of Key Lento, past the small island northeast of Kenton's shop.",
    "Found during the Island Dreams mission; cleared by collecting its 10 doubloons.",
    "Not one of Kenton's seven sets, but counts toward the 33.",
    "East of Key Lento past the small island northeast of Kenton's shop.",
    "found during Island Dreams.",
    "a trench leads down to the wreck.",
  ],
  "underwater-23": [
    "Sunken hotel structure in Mariana County around the Keys.",
    "Just below the surface (about 5 m) off the western waterfront of southern Key Lento beside the coastal docks.",
    "large submerged rectangular structure.",
  ],
  "underwater-24": [
    "Artificial reef made of trolley cars in Mariana County around the Keys.",
    "In the bay between Key Lento and Mile Zero, west of a narrow north-south islet.",
    "three submerged streetcars.",
    "about 25 m (allthings).",
  ],
  "underwater-25": [
    "Seabed research facility under a yellow platform, north of Mile Zero Air Station.",
    "A meteorite sits on a table inside.",
    "Yellow platform protruding from the sea north of Mile Zero, beyond the air station's northern islets in Leonida Bay.",
    "hatch by the Do Not Enter sign.",
  ],
  "underwater-26": [
    "Giant animal remains on the seabed in Mariana County; named for Leonida Bay.",
    "About 10 m deep, southwest of Watson Bay, west of small islets along the marsh shore south of town.",
    "large skeletal remains.",
  ],
  "underwater-27": [
    "Giant animal remains on the seabed in Mariana County, named for Bobcat Key.",
    "About 5 m deep, just off the beach directly south of Bobcat Key's airstrip, northwest of Watson Bay.",
    "exposed skeleton.",
  ],
  "underwater-28": [
    "Huge animal skeleton on the seabed in Mariana County.",
    "About 20 m deep, offshore west-southwest of Bobcat Key's southern beach (hooked beach), much farther out than the Bobcat carcass.",
    "large rib cage among rocks.",
  ],
  "underwater-29": [
    "Giant animal remains on the seabed in Mariana County, named for Capri Sound.",
    "About 5 m deep, shallow, between Capri and Belpoint (Gfinity: southwest of Capri.",
    "GTA6 Ops: east of Belpoint's southern end, sandy seabed).",
  ],
  "underwater-30": [
    "Seabed research facility deep in the sea off the Kelly County coast, west of Wild Hog Point.",
    "Yellow platform west of Wild Hog Point, offshore, Kelly County.",
    "very deep, scuba required.",
    "hatch by the Do Not Enter sign.",
  ],
  "underwater-31": [
    "Underwater circular sculpture off the Port Gellhorn coast, Kelly County.",
    "Ring of upright human-shaped figures on the seabed off the Port Gellhorn coast, Kelly County.",
    "a meteorite fragment on the southern edge (gtabase).",
  ],
  "underwater-32": [
    "Steel tentacles wrapped around a broken ship on the seabed, southeast of Gloriana Key, Vice-Dale County.",
    "Steel tentacles around a broken ship far offshore southeast/south of Gloriana Key near the southern map edge.",
    "GTA6 Ops: south of a long pier on the southeast coast of the island south of Catalan Bay.",
  ],
  "underwater-33": [
    "Seabed research facility at the far eastern edge of the map, east of Little Hardin Island, off the Leonard County coast.",
    "A computer inside hints at other Burg facilities elsewhere (gtabase lead).",
    "Yellow platform east of Little Hardin Island at the far east edge of the map, Leonard County.",
    "hatch by the Do Not Enter sign.",
  ],
};
