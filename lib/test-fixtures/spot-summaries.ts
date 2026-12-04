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
    "Capri mansion, upstairs to the second floor.",
    "Table or dresser at the foot of the stairs to the third floor.",
    "Coconut Cove Ct (IGN).",
    "Push Square: forced entry, small chest of drawers.",
  ],
  "cards-corkers-10": [
    "Small house on Watson Bay's north island, by the river.",
    "Hallway, a woman on the floor, bedroom on the right furthest from the door.",
    "Card on a stand (a table per IGN); silver card.",
    "Forced entry gets you reported (VIFG).",
  ],
  "cards-corkers-15": [
    "Wooden house, upstairs porch, bench.",
    "IGN: patio bench next to a gnome, Seabell Ave.",
    "Watson Bay.",
  ],
  "cards-corkers-09": [
    "Station between Grassrivers and the county's north (IGN).",
    "Floor next to the bench closest to the ticket window.",
    "A red gym bag lies beside it.",
  ],
  "cards-corkers-13": [
    "Radio tower beside the county sheriff's office, US-82.",
    "Climb it; electrical junction box at the top.",
    "gta.wiki files a tower card under Watson Bay.",
  ],
  "cards-corkers-11": [
    "Salton, a chess table under an overhang.",
    "IGN: blue recreation shelter by an apartment complex, SW 4th St.",
    "Deep red card.",
  ],
  "cards-corkers-21": [
    "Rockridge rooftop, ground near some chairs.",
    "Yellow apartment complex, NW 9th St (IGN).",
    "Gold card.",
  ],
  "cards-corkers-01": [
    "Peacock Bay mall, tower at the northwest corner.",
    "Railing at the very top, lawn chairs looking down on the mall.",
    "gta.wiki: top cabana over the plaza.",
  ],
  "cards-corkers-14": [
    "Tequesta tram station bench.",
    "IGN: north end of the west side, train station in northern Tequesta.",
    "Deep red card.",
  ],
  "cards-corkers-24": [
    "Safe inside a storage garage, Tequesta.",
    "IGN: southern garage of a motel on Bayside Dr.",
    "Gold card; no code or method given.",
  ],
  "cards-corkers-03": [
    "Washington Beach, closed refreshments stand.",
    "Counter (VIFG) or ledge round the kiosk (IGN).",
    "Standard card.",
  ],
  "cards-corkers-19": [
    "Ocean Beach park, baseball field at the northwest corner.",
    "Western dugout, under the roof by the cooler.",
    "Bronze card; gym bag nearby (IGN).",
  ],
  "cards-corkers-05": [
    "Hamlet car wash, office fridge.",
    "IGN: staff room, Vine St, western Hamlet.",
  ],
  "cards-corkers-06": [
    "Galerina St, Hamlet; upper floor railing.",
    "East of a grocery store (VIFG).",
    "IGN: large yellow apartment complex, end of the balcony railing.",
  ],
  "cards-corkers-12": [
    "Southside rooftops, ground by a chair.",
    "IGN: steakhouse roof, SW 10th Ave, near the roof door.",
    "Navy blue card.",
  ],
  "cards-corkers-20": [
    "Balsero, US National Mail Service, corkboard inside.",
    "IGN: desk by the entrance, warehouse on NW 17th St.",
    "Silver card.",
  ],
  "cards-corkers-23": [
    "VCIA, room behind Lost and Found.",
    "On a desk; entering calls the police.",
    "IGN: under a folder on the tables, silver card.",
  ],
  "cards-corkers-02": [
    "Ambrosia, bench outside the public restrooms.",
    "Baseball field's dugout bench, west Ambrosia (IGN).",
    "Duplicate at the motel kitchen fridge in Chapter 2.",
  ],
  "cards-corkers-22": [
    "Frogswater, detached garage, workbench.",
    "IGN: barn-shaped garage, farmhouse, US-70, west side.",
    "Bronze card.",
  ],
  "cards-corkers-08": [
    "Belville, pool, lounge chair, ground.",
    "IGN: two beach chairs, pink house, east of town.",
    "Deep red card.",
  ],
  "cards-corkers-16": [
    "Belville, northern row of houses, westernmost one.",
    "Garage must be broken into; bench by a baseball bat.",
    "IGN: white house, Grave Ave, counter on the side wall; bronze card.",
  ],
  "cards-corkers-17": [
    "Waning Sands garage, back counter.",
    "IGN: mansion, Catalan Blvd, counter in a corner.",
    "Silver card.",
  ],
  "cards-corkers-04": [
    "Moreau Ranger Station, wall at the back.",
    "IGN: stone railing on the patio, by the river, east Moreau.",
    "Standard card.",
  ],
  "cards-corkers-07": [
    "East Lummox County, property with gnomes.",
    "Shipping container; IGN: front yard, stack of wood, Tallaloko Lake Rd.",
    "Silver card.",
  ],
  "cards-panic-03": [
    "Key Lento dock, barrel beside the charter shop's entrance.",
    "Push Square: left of the entrance, Dolphin Dr.",
    "Standard card.",
  ],
  "cards-panic-04": [
    "Trailer a little west of Jason's house.",
    "Bedroom nightstand with an ammo box.",
    "Peach Palm Dr; Push Square: northern end, bedside cabinet.",
  ],
  "cards-panic-07": [
    "Watson Bay east edge, green house.",
    "Makeshift carport with storage shelves; second shelf from the bottom.",
    "Silver card; Seabell Ave.",
  ],
  "cards-panic-19": [
    "Thrift shop's rear storage unit, La Perle, Del Rio Blvd.",
    "Locked (VIFG); gta.wiki: a garage you can break open.",
    "Card on a shelf at the back.",
  ],
  "cards-panic-21": [
    "Aguilar Apartments, Salton, SW 6th Ave.",
    "Eastern tower, top of the roof, highest corner.",
    "Edge in front of a lawn chair; Gold card.",
  ],
  "cards-panic-05": [
    "Yellow apartment complex, NW 5th St.",
    "Middle flat on the lower floor.",
    "Back room desk; standard card.",
  ],
  "cards-panic-06": [
    "White brick house, Little Cuba, NW 3rd Ave.",
    "Upstairs balcony; metal railing.",
    "gta.wiki says rooftop.",
  ],
  "cards-panic-10": [
    "Red and white complex split into two halves, northern Little Cuba.",
    "Passage between them, beneath the staircase.",
    "Grimy washing machine; Silver card.",
  ],
  "cards-panic-17": [
    "Roof of the Payday Loans shop, northern Little Cuba, NW 4th Ave.",
    "Ladder up; edge of the roof by the ladder.",
    "Lawn chair nearby; Silver card.",
  ],
  "cards-panic-02": [
    "Bridge over the canal between Tequesta and Downtown.",
    "Control tower, room upstairs, desk.",
    "Standard card.",
  ],
  "cards-panic-12": [
    "Elevated tram stop spanning South Vice Ave.",
    "Upstairs platform; northern bench, far end.",
    "Purple card.",
  ],
  "cards-panic-20": [
    "Empty antique shop west of a jewelry store, Decor District.",
    "Back room marked staff only, southeast; card pinned to a board (corkboard or clipboard).",
    "NE 19th St and Crockett Ter; Silver card.",
  ],
  "cards-panic-13": [
    "Avast Apartments, Washington Beach, Atlantic Ave.",
    "Rooftop seating area; desk unit with a folder.",
    "Silver card; a climb.",
  ],
  "cards-panic-15": [
    "Yellow and teal flats, Ocean Beach, Grape St.",
    "Second floor in front of the lift, balcony on the right.",
    "On the railing; Purple card.",
  ],
  "cards-panic-08": [
    "Pink house in Southside, SW 12th St.",
    "Back patio, wooden railing.",
    "Yellow card.",
  ],
  "cards-panic-01": [
    "Outdoor sports courts behind the rec center, north Ambrosia.",
    "Between two tennis courts and a basketball court.",
    "Top seat of the bleachers furthest north; standard card; Willow Ave.",
  ],
  "cards-panic-16": [
    "Blue trailer, west Ambrosia, Meadowlark Rd.",
    "Kitchen fridge, card on its side.",
    "Bronze card; gta.wiki: the middle trailer.",
  ],
  "cards-panic-23": [
    "Motel and gas station on US-35, north of the town; room 115 has a safe.",
    "Stoned guy in the tub gives the clue; code 4242 in three guides.",
    "Silver card; US-35 (IGN).",
  ],
  "cards-panic-24": [
    "Abandoned house in the swamp, south Emerald Springs.",
    "Drop in through the roof; safe on a crate in the corner.",
    "Planted explosives blow it open; Gold card.",
  ],
  "cards-panic-09": [
    "Big white villa, south Waning Sands, Mamey Cir.",
    "Garage; counter at the back with a magazine.",
    "Purple card.",
  ],
  "cards-panic-14": [
    "Billboard above I-97 behind a gas station.",
    "Up to its catwalk; corner of the floor next to a chair.",
    "Yellow card.",
  ],
  "cards-panic-18": [
    "Beige villa on the water, Waning Sands, Flamingo Pkwy.",
    "Separate garage; counter beside a cooler.",
    "Gold card.",
  ],
  "cards-panic-11": [
    "Grey house, Lake Tallaloko's east side.",
    "Base of the hoop on the front lawn.",
    "Yellow card; gta.wiki warns of a dog.",
  ],
  "cards-panic-22": [
    "Camper on the river's edge, northwest East Lummox, near I-297.",
    "Safe sits on the minifridge.",
    "Bronze card; no code given.",
  ],
  "cards-wrestling-10": [
    "Rail-mounted container crane, north Watson Bay, by the water.",
    "Ladders, follow the steps round, duck under the arm.",
    "Ledge on the far side of the walkway.",
  ],
  "cards-wrestling-12": [
    "Watson Bay, house with a small gym in back.",
    "Ground by the punching bag, magazine beside it.",
    "House colour differs: pink vs red.",
  ],
  "cards-wrestling-11": [
    "Grassrivers settlement south of Hamlet, off Aminita Rd.",
    "Shack with a decapitated alligator; card in the mouth.",
    "Other copy: yellow box on a Grayson back deck (random loot).",
  ],
  "cards-wrestling-04": [
    "Abandoned yellow train car beside Seabell Ave, north of the county.",
    "Climb through the gap; card on the floor among rubbish.",
    "gta.wiki files it under Watson Bay.",
  ],
  "cards-wrestling-05": [
    "Harper Simmons Legal Services, Rockridge, by Fleeca Field.",
    "Right-hand lift to the roof, door opposite the stairwell, behind the exit.",
    "Ledge by some plastic chairs; helicopter works.",
  ],
  "cards-wrestling-01": [
    "Hamlet, backyard wrestling ring behind a green and white house.",
    "Landmark: Boone Speedway, the house lies to its east.",
    "Wooden bleachers beside the ring.",
  ],
  "cards-wrestling-02": [
    "Gloriana Key, abandoned Aqua Stadium.",
    "Platform above the seats, ladder through the hatch to the roof.",
    "Card immediately left, by garden gnomes (and a hammer); Push Square says break in.",
  ],
  "cards-wrestling-03": [
    "Western Ambrosia trailer park, southeast of a gun shop.",
    "Black sofa behind a green and white mobile home.",
    "PowerPyx mislabels the county.",
  ],
  "cards-wrestling-08": [
    "Wild Hog Point, lone trailer on the western beach.",
    "Living room, table between two armchairs.",
    "gta.wiki pins disagree.",
  ],
  "cards-wrestling-09": [
    "Manifest Canyon camp, three treehouses, east of the shooting range.",
    "Ladders up to the one with a red sheet.",
    "Floor by a small chair.",
  ],
  "cards-wrestling-06": [
    "The Boulder Cabin, east of Mount Kalaga National Park.",
    "Porch, floor by the front door, small backpack.",
  ],
  "cards-wrestling-07": [
    "Grey and red mobile home, Mount Kalaga National Park.",
    "Bedroom, dressing table (PowerPyx) or bedside cabinet (Push Square).",
    "Push Square places it in south-west Lummox County.",
  ],
};
