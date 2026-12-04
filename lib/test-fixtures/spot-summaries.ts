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
  "reading-01": [
    "Key Lento 247 store (PP, VIFG, gta.wiki); PP's map tooltip: a convenience store at a gas station.",
    "Position: the rack of magazines, same rack as Off the Hook.",
    "Comic; its only listed copy.",
  ],
  "reading-02": [
    "Key Lento 247 store (PP, VIFG, gta.wiki).",
    "Position: rack of magazines, next to RX Men.",
    "Also at Jason's house in Chapter 1; gta.wiki has a Port Gellhorn pin.",
  ],
  "reading-03": [
    "Key Lento: table in a yard (PP: house east of Coastal Auto Care).",
    "VIFG and Push Square: the yard of the psychic shop; Push Square hops the fence from the decorated house next door.",
    "Other copies: Lost Vista trailer, Port Gellhorn (VIFG).",
  ],
  "reading-04": [
    "VIFG: swap box sits on Dolphin Dr.",
    "Push Square: tortoise shelf, Key Lento housing estate; gta.wiki: turtle bookcase by the road, house in front.",
    "Swap 2 of 7.",
  ],
  "reading-05": [
    "Southwind bar called Chicky's: copy lies on a table (PP, VIFG).",
    "Southwind is a town on Goose Key (gta.wiki).",
  ],
  "reading-06": [
    "Southwind: the dock building NE of Chicky's, lower deck, on a table (PP, VIFG).",
    "Ajax Gym copy is behind a story mission; Goose Key pier bar copy (VIFG).",
  ],
  "reading-07": [
    "Capri house on the NW road (PP, VIFG).",
    "Bed, bedroom on the right at the top of the stairs; residents attack, can be knocked out.",
    "Bayside copy missable.",
  ],
  "reading-08": [
    "Swap 7 of 7 is in Capri (PP, VIFG; gta.wiki pin).",
    "PP screenshots only: map street label Fortuna St; coffin bookcase with a skeleton; Halloween yard.",
  ],
  "reading-09": [
    "Swap 1 of 7 is in Watson Bay (PP, VIFG; gta.wiki pin).",
    "PP screenshots only: map street label Beaumont Ave; blue painted box on a post beside a white porch.",
  ],
  "reading-10": [
    "Little Cuba: the Ron convenience store (Stop'n'Snack) (PP, VIFG).",
    "Position: the magazines rack.",
    "VIFG alone: an Issue 1 on a La Perle Xero rack.",
  ],
  "reading-11": [
    "Little Cuba: a motel next to Fast Cash, a pawn store; upstairs room (PP, VIFG).",
    "Position: bedroom table.",
    "Other copies: Bayside (missable), Key Lento resort bar.",
  ],
  "reading-12": [
    "La Perle: the house sits north of the apartment where Tyrone lives (PP, VIFG).",
    "Position: kitchen table.",
    "Jason's house copy is Chapter 1 only.",
  ],
  "reading-13": [
    "Stockyard: the Lot6 bar sits on one side, the speedshop rentals on the other; the building between them (PP, VIFG).",
    "Position: central office, on a table.",
    "Push Square: Lot 6 roof entry, Snap Gun break-in, staff room down the stairs; gta.wiki: next to the couches.",
  ],
  "reading-14": [
    "Stockyard: clothing shop Dr Froogal (PP, VIFG).",
    "Position: table in the furthest back area.",
    "Cover reads Wizard Wang (motel-cards note); some guides print Zang.",
  ],
  "reading-15": [
    "Tequesta Retreat: gazebo by the building on the north tip (PP, VIFG).",
    "Position: table, with a card beside it.",
    "Second copy upstairs at Jack of Hearts, Crosstown (VIFG, Push Square).",
  ],
  "reading-16": [
    "Ocean Beach: the park has a square apartment block on its north side, WHS to its SW (PP, VIFG).",
    "Position: 3rd floor, NE corner apartment, bedroom.",
    "Jason's house copy is Chapter 1 only.",
  ],
  "reading-17": [
    "Leaf Links: the northernmost house (PP, VIFG).",
    "Position: couch at the back by the pool; one guard.",
    "gta.wiki has other Endowed pins.",
  ],
  "reading-18": [
    "Hamlet 247 store (PP, VIFG, gta.wiki).",
    "Position: the shelf next to the cashier holds three titles (gta.wiki).",
    "Another copy at a Washington Beach Ron Stop'n'Snack (VIFG).",
  ],
  "reading-19": [
    "Hamlet 247 store (PP, VIFG, gta.wiki).",
    "Position: the shelf next to the cashier holds three titles (gta.wiki).",
    "VIFG alone: Issue 1 on a La Perle Xero rack.",
  ],
  "reading-20": [
    "Hamlet 247 store (PP, VIFG, gta.wiki).",
    "Position: the shelf next to the cashier holds three titles (gta.wiki).",
    "Also at Jason's house (Chapter 1).",
  ],
  "reading-21": [
    "Hamlet: Mariana's Cafeteria; the apartment row lies to its west, middle block (PP, VIFG).",
    "Position: 2nd floor, left flat that is broken into, table just inside the door.",
    "gta.wiki: the coffee table in the messy first flat up the stairs.",
  ],
  "reading-22": [
    "Southside Xero Food Mart (PP, VIFG).",
    "Position: the magazines rack; no further landmark in any guide.",
    "PP files Southside under Vice City, VIFG under Vice-Dale County.",
  ],
  "reading-23": [
    "Southside Xero Food Mart (PP, VIFG).",
    "Position: the magazines rack, next to Driveshaft.",
    "Second copy: Dolphin Dr party house, Key Lento (VIFG, Push Square).",
  ],
  "reading-24": [
    "Swap 3 of 7 is in Southside (PP, VIFG).",
    "PP screenshots only: the street label on the map is SW 12th Ave.",
    "A painted box under a yellow roof, in the yard of an orange-walled house.",
  ],
  "reading-25": [
    "Swap 4 of 7 is on Vespucci Island (PP, VIFG).",
    "PP screenshots only: map street label Neptune Cir; striped lighthouse box on a roadside lawn.",
  ],
  "reading-26": [
    "Gellhorn: Alpha convenience store (PP); VIFG: Alpha Gas, NE of the motel.",
    "Position: the magazines rack.",
    "No place in gta.wiki.",
  ],
  "reading-27": [
    "Port Gellhorn: Eager Beaver Express (PP, VIFG); gta.wiki: a grocery store, at the entrance.",
    "Position: the magazines rack, next to Foiled.",
    "Another copy at the Kalaga Reservoir lookout (VIFG, Push Square).",
  ],
  "reading-28": [
    "Port Gellhorn: Eager Beaver Express (PP, VIFG, gta.wiki).",
    "Position: the magazines rack, next to 11:59.",
    "Alternates: Belville garage bed (VIFG), Grassrivers fishing-compound shack (Push Square).",
  ],
  "reading-29": [
    "Manifest Canyon: Farmer Scrumpy's Apple Orchard (PP, VIFG).",
    "Position: barrel in the rear room, entered by the open door at the back; the tractor is the way up; a card is there too.",
    "gta.wiki pin: Port Gellhorn.",
  ],
  "reading-30": [
    "Swap 6 of 7 is in Ambrosia (PP, VIFG; gta.wiki pin).",
    "PP screenshots only: map street label Reservoir St; red boat-shaped shelf on the verge.",
  ],
  "reading-31": [
    "Belville: house north of Peewees, next door to a story stranger's house (PP, VIFG).",
    "Position: living room.",
    "gta.wiki: that stranger's garage table.",
  ],
  "reading-32": [
    "Swap 5 of 7 is in Waning Sands (PP, VIFG; gta.wiki pin).",
    "PP screenshots only: map street label Mamey Cir; mushroom shelf on a house lawn.",
  ],
  "reading-33": [
    "Millport: Jacob's Tavern (PP, VIFG).",
    "Position: a table.",
    "Alternates: Moreau motel reception (Push Square, VIFG), Key Lento marina office (VIFG, gta.wiki).",
  ],
  "reading-34": [
    "Millport: the logging camp is a short way north of the town (PP, VIFG).",
    "Position: small office building, counter top.",
    "Second copy: Key Lento Sunset Dr beach house (VIFG, Push Square).",
  ],
  "cards-corkers-18": [
    "Capri: second floor of the building, on a table at the foot of the stairs to the third floor (VIFG, PowerPyx).",
    "Mansion on Coconut Cove Ct, western Capri: dresser by the staircase on the second floor (IGN).",
    "Very modern house (Push Square).",
    "breaking in is needed (Push Square).",
    "small chest of drawers by the staircase (Push Square).",
    "Upstairs, table under a flower painting (gta.wiki).",
  ],
  "cards-corkers-10": [
    "Watson Bay, small house: down the hallway past the woman lying on the floor, a stand in the right-hand bedroom, the one furthest from the door (VIFG).",
    "breaking in gets you reported (VIFG).",
    "Watson Bay: stand in the bedroom on the right past the woman in the hallway (PowerPyx).",
    "Riverfront house on Watson Bay's north island, table against a bedroom wall (IGN).",
  ],
  "cards-corkers-15": [
    "Watson Bay: bench on the front porch upstairs (VIFG, PowerPyx).",
    "Wooden house on Seabell Ave: bench on the patio next to a gnome (IGN).",
  ],
  "cards-corkers-09": [
    "Grassrivers train station: floor, bench nearest the ticket window (VIFG).",
    "Floor beside the bench closest to the ticket-buying window (PowerPyx).",
    "Train station between Grassrivers and North Mariana County: ground between a red gym bag and a bench (IGN).",
  ],
  "cards-corkers-13": [
    "Grassrivers: radio tower, junction box at the very top (VIFG, PowerPyx).",
    "Radio tower outside the Mariana County Sheriff's Office on US-82 (IGN).",
    "electrical box at the very top (IGN).",
  ],
  "cards-corkers-11": [
    "Salton: chess table under the overhang (VIFG, PowerPyx).",
    "Southern Salton, SW 4th St: under a blue recreation area beside an apartment complex, in a holder by a chess board (IGN).",
  ],
  "cards-corkers-21": [
    "Rockridge: on the roof of the building, on the ground by some chairs (VIFG, PowerPyx).",
    "Eastern Rockridge, NW 9th St: yellow apartment complex roof, under a lawn chair (IGN).",
  ],
  "cards-corkers-01": [
    "Peacock Bay: the mall with the Nola store (VIFG).",
    "very top of the northwest rooftop tower, on the railing by the lawn chairs overlooking the mall (VIFG).",
    "Highest point of the building, lawn chairs overlooking the mall, on the banister (PowerPyx).",
    "Top tower of the Aurora Theaters, on the railing (IGN).",
  ],
  "cards-corkers-14": [
    "Tequesta: bench at the tram station (VIFG, PowerPyx).",
    "Northern Tequesta train station: northern bench on the west side (IGN).",
  ],
  "cards-corkers-24": [
    "Tequesta: in a safe inside the storage garage (VIFG, PowerPyx).",
    "Sunrise Motel on Bayside Dr: safe in the southern garage (IGN).",
  ],
  "cards-corkers-03": [
    "Washington Beach: counter of the refreshment stand that is shut (VIFG).",
    "On the refreshments stand that's closed (PowerPyx).",
    "Closed Sandy Snacks kiosk: on the ledge going around it (IGN).",
  ],
  "cards-corkers-19": [
    "Ocean Beach, northwest corner of the park, baseball field: ground in the western dugout, under the roof by the cooler (VIFG).",
    "Under the overhang by the cooler (PowerPyx).",
    "Large park in Ocean Beach: dugout of a baseball field, on the ground by a gym bag (IGN).",
  ],
  "cards-corkers-05": [
    "Hamlet: car wash office, stuck to the fridge (VIFG, PowerPyx).",
    "Hamlet Car Wash on Vine St, western Hamlet: staff room, side of the fridge (IGN).",
  ],
  "cards-corkers-06": [
    "Hamlet: railing of the upper floor of a building on Galerina Street, just east of Ramon's Groceries (VIFG).",
    "Banister on the second floor (PowerPyx).",
    "Central Hamlet, Galerina St: large yellow apartment complex, second-floor balcony, end of the railing (IGN).",
  ],
  "cards-corkers-12": [
    "Southside: up on the rooftops, on the ground next to a chair (VIFG, PowerPyx).",
    "Sloppy Joe's Steakhouse roof off SW 10th Ave: by the entrance door access and a folding chair (IGN).",
  ],
  "cards-corkers-20": [
    "Balsero: corkboard inside the US National Mail Service building (VIFG, PowerPyx).",
    "Southern Balsero, NW 17th St: U.S. National Mail warehouse, on a desk by the entrance (IGN).",
  ],
  "cards-corkers-23": [
    "VCIA: room behind the Lost & Found, on a desk (VIFG, PowerPyx).",
    "the police come if you walk in (VIFG, PowerPyx).",
    "VCIA terminals: under a folder on the tables in the middle of the room behind the Lost & Found (IGN).",
  ],
  "cards-corkers-02": [
    "Ambrosia: bench just outside the public restrooms (VIFG, PowerPyx).",
    "Edge of a bench in the dugout of the baseball field on Ambrosia's west side (IGN).",
    "Second copy: Starlet Motel kitchen in Port Gellhorn, on the fridge, until the end of Chapter 2 (Push Square, VIFG, gta.wiki).",
    "Bench by the Ambrosia baseball field (gta.wiki).",
  ],
  "cards-corkers-22": [
    "Frogswater: workbench in the detached garage (VIFG, PowerPyx).",
    "Western Frogswater: barn-shaped detached garage by a large farmhouse on US-70, on a workbench (IGN).",
  ],
  "cards-corkers-08": [
    "Belville: on the ground beside a lounge chair by a pool (VIFG, PowerPyx).",
    "Pool side between two beach chairs behind a pink house, east of Belville (IGN).",
  ],
  "cards-corkers-16": [
    "Belville: northern row of houses west of Andy's house, the westernmost one's garage (break in), workbench by a baseball bat (VIFG).",
    "Garage bench by the baseball bat (PowerPyx).",
    "Western Belville, Grave Ave: white house, garage side wall counter (IGN).",
    "Garage, desk on the right by a bat (gta.wiki).",
  ],
  "cards-corkers-17": [
    "Waning Sands: garage, counter at the back (VIFG, PowerPyx).",
    "Mansion on Catalan Blvd, southern Waning Sands: garage corner counter (IGN).",
  ],
  "cards-corkers-04": [
    "Moreau: concrete wall behind the Ranger Station (VIFG, PowerPyx).",
    "Eastern Moreau: stone railing on the patio outside the Moreau Pass State Park Ranger Station, near the river (IGN).",
  ],
  "cards-corkers-07": [
    "East Lummox County: property full of garden gnomes, in the shipping container (VIFG, PowerPyx).",
    "Ranch on Tallaloko Lake Rd: shipping container in the front yard, corner of a stack of wood (IGN).",
  ],
  "cards-panic-03": [
    "Key Lento: top of a barrel outdoors beside Kenton's shop (VIFG).",
    "Wooden barrel outside the Island Dreams dock (PowerPyx).",
    "Northeastern Key Lento: barrel against the side of the Island Dreams Boat Charters building at the end of the dock (IGN).",
    "Dolphin Dr: barrel just left of the Island Dreams shop entrance (Push Square).",
  ],
  "cards-panic-04": [
    "Key Lento: trailer just west of Jason's house, bedroom, nightstand by a box of ammo (VIFG).",
    "Bedroom nightstand in the trailer (PowerPyx).",
    "Northern Key Lento, Peach Palm Dr: yellow and white mobile home, bedside table in the bedroom (IGN).",
    "Yellow and white trailer on Peach Palm Dr (Push Square).",
    "northern end by the bedroom, bedside cabinet (Push Square).",
  ],
  "cards-panic-07": [
    "Eastern Watson Bay: green house with a makeshift side carport (VIFG).",
    "storage shelves, one up from the bottom (VIFG).",
    "Shelves in the makeshift carport (PowerPyx).",
    "Green house off Seabell Ave: storage cabinet under the overhang, second shelf from the bottom (IGN).",
  ],
  "cards-panic-19": [
    "La Perle: the locked lockup behind the Tropical Thrift shop, northwest of Aunt Zola's Soul Food (VIFG).",
    "shelf at the back (VIFG).",
    "Shelf inside the garage (PowerPyx).",
    "Del Rio Blvd: shelf in the back of the lockup behind the Tropical Thrift shop (IGN).",
  ],
  "cards-panic-21": [
    "Salton: Aguilar Apartments, top of the eastern tower, highest corner of the roof, on the edge in front of a lawn chair (VIFG).",
    "Highest point in the building's corner, edge in front of a lawn chair (PowerPyx).",
    "Eastern tower of Aguilar Apartments on SW 6th Ave: ledge around the high roof (IGN).",
  ],
  "cards-panic-05": [
    "Rockridge: yellow apartment block, middle ground-floor apartment, desk in the small back room (VIFG).",
    "Lower middle apartment, back room, on a desk (PowerPyx).",
    "Yellow apartment complex on NW 5th St: middle apartment on the first floor, desk in a small room (IGN).",
  ],
  "cards-panic-06": [
    "Little Cuba: white brick house, second-floor balcony, on the metal railing (VIFG).",
    "Railing upstairs (PowerPyx).",
    "White brick house on NW 3rd Ave: metal railing of the second-floor balcony (IGN).",
  ],
  "cards-panic-10": [
    "Northern Little Cuba: red-and-white apartment complex built in two halves (VIFG).",
    "passage between them under the staircase, grimy washing machine (VIFG).",
    "Washing machines outside (PowerPyx).",
    "Northbrook Dr: dirty washing machine under a staircase between the two halves (IGN).",
  ],
  "cards-panic-17": [
    "Little Cuba: ladder to the roof of the Payday Loans store (VIFG).",
    "roof edge beside the ladder, near a lawn chair (VIFG).",
    "Roof above Payday Loans, near the lawn chair (PowerPyx).",
    "NW 4th Ave, northern Little Cuba: roof edge by a ladder above the Payday Loans Store (IGN).",
  ],
  "cards-panic-02": [
    "Tequesta: control tower of the Catalan Blvd bridge over the canal between Tequesta and Downtown (VIFG).",
    "control room at the top, on the desk (VIFG).",
    "Bridge control room upstairs (PowerPyx).",
    "Desk inside the Catalan Blvd bridge control tower (IGN).",
  ],
  "cards-panic-12": [
    "Tequesta: platform of the raised tram station spanning South Vice Ave, end of the northern bench (VIFG).",
    "Bench at the tram station upstairs (PowerPyx).",
    "End of the northern bench in the train station over South Vice Ave (IGN).",
  ],
  "cards-panic-20": [
    "Decor District: Brock's Antiques, the empty shop just west of Roval Jewelry (VIFG).",
    "staff-only room in the southeast corner, hanging on the wall board (VIFG).",
    "Staff room, corkboard (PowerPyx).",
    "Brock's Antiques staff-only room, clipboard on the wall (IGN).",
    "corner of NE 19th St and Crockett Ter (IGN).",
  ],
  "cards-panic-13": [
    "Washington Beach: Avast Apartments, outdoor seating area on the roof (VIFG).",
    "folder on the desk unit (VIFG).",
    "Desk in the rooftop outdoor living area (PowerPyx).",
    "Avast Apartment building on Atlantic Ave: folder on a cabinet in the roof courtyard (IGN).",
  ],
  "cards-panic-15": [
    "Ocean Beach: yellow-and-teal apartment block, second floor in front of the lift, railing of the right-hand balcony (VIFG).",
    "Banister on the second floor in front of the elevator (PowerPyx).",
    "Grape St: yellow and teal apartment building, second-floor balcony on the right side, railing (IGN).",
  ],
  "cards-panic-08": [
    "Southside: round the back of a pink house, wooden railing of the back porch (VIFG).",
    "Banister on the back porch (PowerPyx).",
    "Pink house on SW 12th St: wood railing around the back patio (IGN).",
  ],
  "cards-panic-01": [
    "Northern Ambrosia: behind the Colonel Crystal Recreation Center, by the two tennis courts and the basketball court (VIFG).",
    "top row of the northernmost bleachers (VIFG).",
    "Bleachers outside the basketball court (PowerPyx).",
    "Willow Ave: top seat of the northernmost bleachers next to the tennis courts and basketball court (IGN).",
  ],
  "cards-panic-16": [
    "Western Ambrosia: blue mobile home, side of the fridge in its kitchen (VIFG, IGN).",
    "Refrigerator inside the trailer (PowerPyx).",
    "Meadowlark Rd (IGN).",
  ],
  "cards-panic-23": [
    "Just north of Ambrosia: Big Day Motel beside the gas station (VIFG).",
    "room 115, safe straight ahead, code 4242 hinted by the man in the bathtub (VIFG).",
    "Room 115 safe, combination 4242 (PowerPyx).",
    "Safe on the cabinet at the back of room 115, US-35 (IGN).",
    "Gas station and motel north of Ambrosia (Push Square).",
    "room 115, safe ahead (Push Square).",
    "the stoned guy in the bathtub hints the code 4242 (Push Square).",
  ],
  "cards-panic-24": [
    "Southern Emerald Springs: abandoned swamp house (VIFG, PowerPyx).",
    "get in through the roof (VIFG, PowerPyx).",
    "safe on a crate in the corner, opened with planted explosives (VIFG, PowerPyx).",
    "Swamp house off Emerald Springs Dr: safe on top of the crate in the corner (IGN).",
  ],
  "cards-panic-09": [
    "Southern Waning Sands: large white villa, garage, counter by the back wall next to a magazine (VIFG).",
    "Garage counter (PowerPyx).",
    "Mamey Cir: counter next to a magazine in the garage (IGN).",
  ],
  "cards-panic-14": [
    "Waning Sands: billboard behind the gas station above the I-97 (VIFG).",
    "walkway, floor corner by a chair (VIFG).",
    "Climb the billboard behind the gas station (PowerPyx).",
    "on the floor by a chair (PowerPyx).",
    "Catwalk corner around the billboard over I-97 (IGN).",
  ],
  "cards-panic-18": [
    "Waning Sands waterfront: large beige villa, detached garage, counter near a cooler (VIFG).",
    "Garage near the cooler (PowerPyx).",
    "Flamingo Pkwy, northeastern Waning Sands: counter in the detached garage (IGN).",
  ],
  "cards-panic-11": [
    "East Lummox County: grey house on the east shore of Lake Tallaloko (VIFG, PowerPyx).",
    "against the base of the basketball hoop on the front lawn (VIFG, PowerPyx).",
    "Gray house on the east side of Lake Tallaloko (IGN).",
    "resting on the hoop's base in the front yard (IGN).",
  ],
  "cards-panic-22": [
    "East Lummox County: red-and-beige camper on the riverbank in the northwest, just off I-297 (VIFG).",
    "safe on top of the minifridge inside (VIFG).",
    "Safe inside the trailer (PowerPyx).",
    "Northwestern East Lummox: camper on the river coast off I-297, safe on the minifridge (IGN).",
  ],
  "cards-pounders-03": [
    "VIFG: party house on Dolphin Dr; go upstairs, bathroom on the left of the entrance, card on the toilet.",
    "PowerPyx: Key Lento, inside a house, bathroom, on the toilet.",
    "IGN: top of the toilet in the bathroom inside the party house on Dolphin Dr, northern Key Lento. Standard.",
    "Push Square: stairs up into the party house, bathroom left of the entrance, card discarded on the toilet.",
  ],
  "cards-pounders-13": [
    "VIFG: Goose Key; screened porch of the house across the street from the Cangrejo St dead-end hoop by the docks, on the TV table (Silver).",
    "PowerPyx: Southwind, TV stand outside of the shed downstairs.",
    "IGN: TV stand on the underside of the house next to the built-in shed, end of Cangrejo St over the water, Southwind. Silver.",
    "gta.wiki: ground floor, outside, on the TV console.",
  ],
  "cards-pounders-01": [
    "VIFG: house on Kingston Rd at the north end of town; first bedroom on the right, card on the floor.",
    "PowerPyx: Watson Bay, first bedroom on the right, card on the floor.",
    "IGN: bedroom floor inside the white hoarder's house on Kingston Rd, northern Watson Bay. Standard.",
  ],
  "cards-pounders-19": [
    "VIFG: safe in a trailer on the southwest shore of Cottonmouth Lake; the code is 44017, in the photos on the wall left of the safe.",
    "PowerPyx: Cottonmouth Lake, inside the safe, code 44017.",
    "IGN: safe on top of the mini fridge in the red, white and yellow camper off Old Fort Rd, western coast of the large southwestern island in Cottonmouth Lake. Bronze.",
  ],
  "cards-pounders-14": [
    "VIFG: outside the parking garage in southern Salton, card slot of the chess table by the entrance (Red).",
    "PowerPyx: Salton, chess table just outside the building.",
    "IGN: card holder in a chess table in front of the Vice City Parking Department parking garage off SW 7th Ave. Deep Red.",
  ],
  "cards-pounders-07": [
    "VIFG: brightly coloured apartment complex; top floor, the apartment's back room, card on a desk.",
    "PowerPyx: Rockridge, Apartment 23 on the top floor, back room, on a desk.",
    "IGN: table in the back room of apartment 21 on the top floor of the color apartment complex on Rialto Cswy, northeastern Rockridge. Silver.",
  ],
  "cards-pounders-08": [
    "VIFG: gym at the Vice Seven Condominiums, southern changing room (Red).",
    "PowerPyx: Tequesta, locker room of the Vice Seven Condominiums Gym.",
    "IGN: corner of a bench in a locker room of the Vice Seven Condominiums Gym near the rooftop bar. Deep Red.",
  ],
  "cards-pounders-24": [
    "VIFG: roof of the Fenestra Plaza tower below the helipad, next to a chair by the roof door that can't be opened.",
    "PowerPyx: Tequesta, roof, next to a chair outside an inaccessible door to the roof.",
    "IGN: wedged inside a magazine next to the door onto the roof of the Fenestra Plaza tower under the helipad, SE 2nd Ave. Gold.",
  ],
  "cards-pounders-10": [
    "VIFG: apartment building with a pool; second-floor walkway on the pool side, card with a box of sports memorabilia on the floor.",
    "PowerPyx: Washington Beach, second floor poolside hallway, box of sports memorabilia on the floor, card with it.",
    "IGN: ground at the corner of the second floor balcony, south side at the back of the yellow and teal waterfront apartment building off Cubera Ln, northwestern Washington Beach. Silver.",
  ],
  "cards-pounders-12": [
    "VIFG: Muscle Sands outdoor gym on the beach; card hangs on the lockers inside the shipping container.",
    "PowerPyx: Ocean Beach, shipping container, hanging on the lockers at the Muscle Sands workout area.",
    "IGN: hanging from an opening at the top of a locker at the back of a shipping container next to the gym on the beach. Yellow.",
  ],
  "cards-pounders-18": [
    "VIFG: Hummingbird Park public pool, low seat that rings a palm tree beside the pool.",
    "PowerPyx: Ocean Beach, a bench in the swimming pool area.",
    "IGN: concrete base of a palm tree next to the Hummingbird Park Pool. Gold.",
  ],
  "cards-pounders-20": [
    "VIFG: apartment building, top floor, ladder where the purple lights are, rooftop lounge, card on the ground by the workout equipment.",
    "PowerPyx: Ocean Beach, roof living area, ladder upstairs by the purple lights, ground near the workout equipment.",
    "IGN: next to a gym bag on the roof courtyard of the light blue apartment building, Atlantic Ave and Viola St, southern Ocean Beach. Silver.",
  ],
  "cards-pounders-11": [
    "VIFG: railing of the front patio at Skeeter's bar.",
    "PowerPyx: Hamlet, banister in front of Skeeter's.",
    "IGN: top of the railing along the front patio of Skeeter's bar, next to a table, Aminita Rd, southern Hamlet. Deep Red.",
  ],
  "cards-pounders-22": [
    "VIFG: small maintenance shed next to a farm; card on the floor under a folding chair.",
    "PowerPyx: Hamlet, floor inside the little shack.",
    "IGN: under a folding chair in the corner of a maintenance shed next to a farm on Farmers Walk, southern Bluegrass. Bronze.",
  ],
  "cards-pounders-16": [
    "VIFG: Balsero, inside a red mobile home, bookcase in the living room.",
    "PowerPyx: Balsero, living room of the trailer.",
    "IGN: middle shelf of a bookshelf in the living room of a red mobile home on NW 22nd Pl, southwestern Balsero. Bronze.",
  ],
  "cards-pounders-21": [
    "VIFG: white mansion at the north end of Casanova Island (listed as Vespucci Island), second-floor gym, TV stand (Gold).",
    "PowerPyx: Rialto Islands, workout room on the second floor.",
    "IGN: TV stand against the wall in the gym on the second floor of the white, modern mansion on Rialto Cswy, northern coast of Casanova Island. Gold.",
  ],
  "cards-pounders-05": [
    "VIFG: Copperheads ball field in northern Ambrosia; windowsill of the recreation pavilion, side under the canopy.",
    "PowerPyx: Ambrosia, windowsill on the canopy side of the building.",
    "IGN: windowsill of the recreation pavilion by the Copperheads field on Reservoir St, northern Ambrosia. Standard.",
  ],
  "cards-pounders-06": [
    "VIFG: green-and-white trailer on the dirt roads off Gellhorn Ave; card hangs on the fridge in the kitchen.",
    "PowerPyx: Port Gellhorn, inside the trailer, hanging on the refrigerator.",
    "IGN: side of the fridge in the kitchen of the green and white mobile home off Gellhorn Ave, western Port Gellhorn. Standard.",
    "Push Square: green and white trailer in western Port Gellhorn; immediately left inside, attached to the fridge.",
  ],
  "cards-pounders-23": [
    "VIFG: apple orchard; climb the tractor parked at the back of the barn into the upper floor, card up there.",
    "PowerPyx: Manifest Canyon, upper part of the barn of the Apple Orchard building, climb the tractor in the back.",
    "IGN: crate next to an old TV in the small room at the back of Farmer Scrumpy's Red Apple Orchard near SR-73. Silver.",
    "gta.wiki: room at the top of the barn, climb the tractor, same room as the magazine.",
  ],
  "cards-pounders-02": [
    "VIFG: seaside pavilion on the north shore of the eastern island; outside, near the bench by the stone railing behind the building.",
    "PowerPyx: Waning Sands, near the bench outside the pavilion.",
    "IGN: top of the stone railing behind the pavilion, northern coast of the eastern island of Waning Sands. Standard.",
  ],
  "cards-pounders-04": [
    "VIFG: inside a garage, lying on the counter.",
    "PowerPyx: Waning Sands, inside the garage on the counter.",
    "IGN: counter in the corner of the detached garage of a farmhouse near I-297, northwestern Waning Sands. Standard.",
  ],
  "cards-pounders-15": [
    "VIFG: garage of the villa east of the Waning Sands Pay 'n' Spray, shelf on the back wall.",
    "PowerPyx: Waning Sands, garage, back wall shelf.",
    "IGN: corner of a shelf hanging from the back wall of the northeastern garage in front of the large waterfront mansion on Flamingo Pkwy. Yellow.",
    "gta.wiki: garage, left side, by the tool rack.",
  ],
  "cards-pounders-17": [
    "VIFG: Millport train station, platform floor between a bench and the payphone.",
    "PowerPyx: Millport, floor next to a bench at the train station.",
    "IGN: ground between a bench and a payphone next to the tracks at the Millport Train Station, southeastern Millport. Silver.",
  ],
  "cards-pounders-09": [
    "VIFG: Stick's Bar on SR-45; the deck along the side of the building, card tucked inside a magazine by the side door.",
    "PowerPyx: Grayson, porch on the side of the house, tucked into a magazine.",
    "IGN: tucked inside a magazine next to the side door on the deck around Stick's Bar on SR-45. Yellow.",
  ],
  "cards-wrestling-10": [
    "Watson Bay, north, by the water: ladders up the container crane that runs on rails (VIFG).",
    "steps round it, under the arm, ledge on the far side of the walkway (VIFG).",
    "Rail-mounted container transporter: ladders, steps around, under the mechanical arm, ledge across the walkway (PowerPyx).",
    "Crane in northern Watson Bay by the water (Push Square).",
    "ledge beside an ashtray and discarded cans (Push Square).",
    "Ledge under a crane by a ladder over the water, north-western Watson Bay (gta.wiki).",
  ],
  "cards-wrestling-12": [
    "Watson Bay: small outdoor gym at the back of a house (VIFG).",
    "on the ground by the punching bag, next to a magazine (VIFG).",
    "Pink house, open area with gym equipment at the back (PowerPyx).",
    "floor by a magazine and punching bag (PowerPyx).",
    "Big red house in western Watson Bay (Push Square).",
    "gym area behind it, under a punching bag (Push Square).",
    "Gym behind the house, beside the punching bag (gta.wiki).",
  ],
  "cards-wrestling-11": [
    "Grassrivers: small settlement south of Hamlet, northeast of the Manatee Motel Kingfishers spot (VIFG).",
    "shack with a severed gator head, card in its mouth (VIFG).",
    "Alternate: shack, mouth of a decapitated alligator (PowerPyx).",
    "Settlement off Aminita Rd south of Hamlet (Push Square).",
    "next to a decapitated crocodile (Push Square).",
    "Next to the headless alligator in the wooden shed (gta.wiki).",
  ],
  "cards-wrestling-04": [
    "Seabell Avenue, north Mariana County: old yellow train car standing alone off the main road (VIFG).",
    "floor among the rubbish (VIFG).",
    "Abandoned yellow train car (PowerPyx).",
    "inside on the floor by some rubbish (PowerPyx).",
    "Abandoned yellow train car by Seabell Ave in North Mariana County (Push Square).",
    "on the floor (Push Square).",
  ],
  "cards-wrestling-05": [
    "Rockridge: Harper Simmons Legal Services building near Fleeca Field (VIFG).",
    "right-hand lift to the roof, door opposite the stairwell, ledge by plastic chairs (VIFG).",
    "a helicopter can land there (VIFG).",
    "Lift on the right, doorway opposite the stairwell, behind the exit, ledge by plastic chairs (PowerPyx).",
    "Lift on the right, door opposite the staircase, behind the exit by chairs and a radio, on the wall (Push Square).",
    "Roof ledge corner above the entrance of the building (gta.wiki).",
  ],
  "cards-wrestling-01": [
    "Hamlet: Backyard American Mania wrestling ring behind the green and white house east of Boone Speedway (VIFG).",
    "wooden bleachers beside the ring (VIFG).",
    "Backyard of a green and white house at the ring (PowerPyx).",
    "Bleachers next to the ring, same house east of Boone Speedway (Push Square).",
    "Bleachers by the wrestling ring (gta.wiki).",
  ],
  "cards-wrestling-02": [
    "Gloriana Key: abandoned Aqua Stadium (VIFG).",
    "platform above the seats, ladder through the hatch to the roof (VIFG).",
    "immediately on the left by garden gnomes (VIFG).",
    "Platform above the seats, ladder to the roof, left by garden gnomes (PowerPyx).",
    "Breaking in to Aqua Stadium (Push Square).",
    "bleachers, platform, ladder to the roof, immediately left (Push Square).",
    "Rusty walkway at the top of the stadium, ladder by the vagrants (gta.wiki).",
    "beside a hammer and lawn gnomes (gta.wiki).",
  ],
  "cards-wrestling-03": [
    "Ambrosia: trailer park in the west, southeast of Biff's Gun Supply (VIFG).",
    "black sofa behind the green and white mobile home (VIFG).",
    "Back garden, black sofa in front of a green and white mobile home (PowerPyx).",
    "Western Ambrosia trailer park south-east of Biff's Gun Supply (Push Square).",
    "discarded black sofa by the green and white trailer (Push Square).",
    "Sofa outside the trailer (gta.wiki).",
  ],
  "cards-wrestling-08": [
    "Wild Hog Point: the lone mobile home on the beach in the west (VIFG).",
    "living room, little table between two armchairs (VIFG).",
    "Beach mobile home, inside, side table in the living room between two chairs (PowerPyx).",
    "Isolated trailer in western Wild Hog Point (Push Square).",
    "table between two arm chairs (Push Square).",
  ],
  "cards-wrestling-09": [
    "Manifest Canyon: small camp with three treehouses east of Rodgers Ranch & Shooting Range (VIFG).",
    "ladders to the one under a red sheet, floor by a small chair (VIFG).",
    "Camp with 3 treehouses (PowerPyx).",
    "the one with a red sheet on top (PowerPyx).",
    "floor next to a small chair (PowerPyx).",
    "Treehouse with the red tarp, up two ladders, on the floor inside (Push Square).",
    "Inside the treehouse covered with a red tarp, on the ground by a pile of magazines (gta.wiki).",
  ],
  "cards-wrestling-06": [
    "Mount Kalaga National Park, east: porch of The Boulder Cabin (VIFG, PowerPyx).",
    "floor by the front door next to a small backpack (VIFG, PowerPyx).",
    "Boulder Cabin porch in eastern Mount Kalaga National Park (Push Square).",
    "floor next to a backpack, on the ground by the front door (Push Square).",
    "Porch of Boulder Cabin, next to the door and a backpack (gta.wiki).",
  ],
  "cards-wrestling-07": [
    "Mount Kalaga National Park: bedroom of a grey and red mobile home (VIFG).",
    "Bedroom area, dressing table (PowerPyx).",
    "Trailer in south-west Lummox County (Push Square).",
    "bedroom, bedside cabinet (Push Square).",
    "Bedroom of the trailer (gta.wiki).",
  ],
};
