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
    "About 5 m deep, shallow, between Capri and Belpoint (Gfinity: southwest of Capri).",
    "GTA6 Ops: east of Belpoint's southern end, sandy seabed.",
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
  "meditation-01": [
    "Balcony of Jason's house, where his training gear sits (VI Field Guide).",
    "Lucia offers it the morning after Down to Earth; follow her and accept. No map marker (KeenGamer).",
    "One session only (Jason). Chapter 1 only; missable; no replay.",
    "If skipped, an alternative 'Learn to Meditate Together' invite arrives by text after Coffee Break, near Port Gellhorn (Dexerto snippet, VGC); sources disagree on whether it must be done to unlock the rest.",
  ],
  "meditation-02": [
    "Small sandbar just off the west coast of Capri, north of the Belpoint island tip.",
    "Reach by boat or swimming; look for a stone pattern in the sand (KeenGamer).",
    "Session 1 of 2 at this spot is done with one character; the two sessions are indistinguishable in sources apart from which character does them (one per character, same place).",
  ],
  "meditation-03": [
    "Small sandbar just off the west coast of Capri, north of the Belpoint island tip.",
    "Reach by boat or swimming; look for a stone pattern in the sand (KeenGamer).",
    "Session 2 of 2 at this spot is done with the other character; the two sessions are indistinguishable in sources apart from which character does them (one per character, same place).",
  ],
  "meditation-04": [
    "End of a wooden dock at the foot of the big lookout tower in the middle of Buckskin Swamp.",
    "Boat or airboat is the practical way; alligators in the water.",
    "Session 1 of 2 at this spot is done with one character; the two sessions are indistinguishable in sources apart from which character does them (one per character, same place).",
  ],
  "meditation-05": [
    "End of a wooden dock at the foot of the big lookout tower in the middle of Buckskin Swamp.",
    "Boat or airboat is the practical way; alligators in the water.",
    "Session 2 of 2 at this spot is done with the other character; the two sessions are indistinguishable in sources apart from which character does them (one per character, same place).",
  ],
  "meditation-06": [
    "Bank of the Emerald River at Camp Moonflower, northwest of the Swamp spot (Beebom).",
    "Session 1 of 2 at this spot is done with one character; the two sessions are indistinguishable in sources apart from which character does them (one per character, same place).",
  ],
  "meditation-07": [
    "Bank of the Emerald River at Camp Moonflower, northwest of the Swamp spot (Beebom).",
    "Session 2 of 2 at this spot is done with the other character; the two sessions are indistinguishable in sources apart from which character does them (one per character, same place).",
  ],
  "meditation-08": [
    "Manifest Canyon, where the railway crosses the highway; high rocks on the south side of the road, just before the railway bridge (VGC), stop and walk back.",
    "Northeast of Port Gellhorn (KeenGamer).",
    "Session 1 of 2 at this spot is done with one character; the two sessions are indistinguishable in sources apart from which character does them (one per character, same place).",
  ],
  "meditation-09": [
    "Manifest Canyon, where the railway crosses the highway; high rocks on the south side of the road, just before the railway bridge (VGC), stop and walk back.",
    "Northeast of Port Gellhorn (KeenGamer).",
    "Session 2 of 2 at this spot is done with the other character; the two sessions are indistinguishable in sources apart from which character does them (one per character, same place).",
  ],
  "meditation-10": [
    "Beside the old waterwheel across the river from the ruined Lawton Co. paper mill in southern Moreau, south of MacAlister Gold Mine.",
    "Short trail north of a gas station at the edge of Mount Kalaga National Park (VGC).",
    "Session 1 of 2 at this spot is done with one character; the two sessions are indistinguishable in sources apart from which character does them (one per character, same place).",
  ],
  "meditation-11": [
    "Beside the old waterwheel across the river from the ruined Lawton Co. paper mill in southern Moreau, south of MacAlister Gold Mine.",
    "Short trail north of a gas station at the edge of Mount Kalaga National Park (VGC).",
    "Session 2 of 2 at this spot is done with the other character; the two sessions are indistinguishable in sources apart from which character does them (one per character, same place).",
  ],
  "meditation-12": [
    "Rocky ledge at the base of the tower that overlooks a mine, in Mount Kalaga National Park.",
    "VGC: cliff edge north and a little east of a hunting supply store and race event.",
    "Session 1 of 2 at this spot is done with one character; the two sessions are indistinguishable in sources apart from which character does them (one per character, same place).",
  ],
  "meditation-13": [
    "Rocky ledge at the base of the tower that overlooks a mine, in Mount Kalaga National Park.",
    "VGC: cliff edge north and a little east of a hunting supply store and race event.",
    "Session 2 of 2 at this spot is done with the other character; the two sessions are indistinguishable in sources apart from which character does them (one per character, same place).",
  ],
  "meditation-14": [
    "Above or beside a waterfall on an east-flowing river, northwest of Tallaloko, south of the railway.",
    "Do not confuse with the Water Wheel spot (Beebom).",
    "Session 1 of 2 at this spot is done with one character; the two sessions are indistinguishable in sources apart from which character does them (one per character, same place).",
  ],
  "meditation-15": [
    "Above or beside a waterfall on an east-flowing river, northwest of Tallaloko, south of the railway.",
    "Do not confuse with the Water Wheel spot (Beebom).",
    "Session 2 of 2 at this spot is done with the other character; the two sessions are indistinguishable in sources apart from which character does them (one per character, same place).",
  ],
  "meditation-16": [
    "Rocky outcrop on the beach east of Waning Sands; follow the shore east (KeenGamer).",
    "VGC calls it a sand patch jutting out from Vinewood Beach on the eastern side of the map.",
    "Session 1 of 2 at this spot is done with one character; the two sessions are indistinguishable in sources apart from which character does them (one per character, same place).",
  ],
  "meditation-17": [
    "Rocky outcrop on the beach east of Waning Sands; follow the shore east (KeenGamer).",
    "VGC calls it a sand patch jutting out from Vinewood Beach on the eastern side of the map.",
    "Session 2 of 2 at this spot is done with the other character; the two sessions are indistinguishable in sources apart from which character does them (one per character, same place).",
  ],
  "meditation-18": [
    "Stone circle at the peak of Mount Kalaga.",
    "Icon appears only after every other spot has been done by both characters; a popup announces it.",
    "VGC: next to two ponds shaped like the UK and Ireland from above; path circles the area.",
  ],
};
