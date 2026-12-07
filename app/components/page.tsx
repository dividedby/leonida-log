import type { Metadata } from "next";
import { CategoryHeader } from "@/components/CategoryHeader/CategoryHeader";
import { Chip } from "@/components/Chip/Chip";
import { ExitSign } from "@/components/ExitSign/ExitSign";
import { LockedRow } from "@/components/LockedRow/LockedRow";
import { MeterStrip } from "@/components/MeterStrip/MeterStrip";
import { NavRow } from "@/components/NavRow/NavRow";
import { PoiSpoiler } from "@/components/PoiSpoiler/PoiSpoiler";
import { PostcardHeader } from "@/components/PostcardHeader/PostcardHeader";
import { PrimaryButton } from "@/components/PrimaryButton/PrimaryButton";
import { ProgressBar } from "@/components/ProgressBar/ProgressBar";
import { DistrictMap } from "@/components/Schematic/DistrictMap";
import { Schematic } from "@/components/Schematic/Schematic";
import { SearchField } from "@/components/SearchField/SearchField";
import { StatRing } from "@/components/StatRing/StatRing";
import { StakesBlock } from "@/components/StakesBlock/StakesBlock";
import { StatStrip } from "@/components/StatStrip/StatStrip";
import { StatRule } from "@/components/StatRule/StatRule";
import { TabBar } from "@/components/TabBar/TabBar";
import { TierIcon } from "@/components/TierIcon/TierIcon";
import { TrainingPlaceRow } from "@/components/TrainingPlaceRow/TrainingPlaceRow";
import { countdownLabel } from "@/lib/gates";
import type { DistrictShape, MapCounty, MapRegion } from "@/lib/map";
import { ChecklistDemo } from "./ChecklistDemo";
import { CounterDemo } from "./CounterDemo";
import { TrophyDemo } from "./TrophyDemo";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Components · Leonida Log",
  robots: { index: false, follow: false },
};

const JASON = {
  name: "Jason",
  stats: [
    { label: "Strength", level: 3 },
    { label: "Cardio", level: 1 },
    { label: "Focus", level: 1 },
  ],
};
const LUCIA = {
  name: "Lucia",
  stats: [
    { label: "Strength", level: 2 },
    { label: "Cardio", level: 2 },
    { label: "Focus", level: 0 },
  ],
};

// Two regions reached, one with nothing left; the other four unreached.
const METER_LEVELS = [
  { level: 1, label: "Running on Empty" },
  { level: 2, label: "Partners in Crime" },
  { level: 3, label: "Crazy in Love" },
  { level: 4, label: "Hot Together" },
];

const TIERS = [
  { tier: 1, name: "Professional" },
  { tier: 2, name: "Hardened" },
  { tier: 3, name: "Violent" },
  { tier: 4, name: "Psycho" },
  { tier: 5, name: "Irredeemable" },
] as const;

const STAKES_LINES = [
  "Right after Sunset, Jason and Lucia talk about staying together. Be at level 3 of 4 or higher when it comes.",
  "At level 3 or 4 no breakup option comes up. At level 2 you can refuse it. At level 1 Lucia raises it and a timeout agrees.",
];

const SCHEMATIC_REGIONS: MapRegion[] = [
  {
    reached: true,
    index: 0,
    name: "Vice City",
    href: "/map/vice-city",
    badge: 0,
  },
  {
    reached: true,
    index: 1,
    name: "Leonida Keys",
    href: "/map/leonida-keys",
    badge: 3,
  },
  { reached: false, index: 2 },
  { reached: false, index: 3 },
  { reached: false, index: 4 },
  { reached: false, index: 5 },
];

// All five counties are reached from the prologue; none has a badge.
const SCHEMATIC_COUNTIES: MapCounty[] = [
  { name: "Kelly County", href: "/map/kelly-county" },
  { name: "Vice-Dale County", href: "/map/vice-dale-county" },
  { name: "Mariana County", href: "/map/mariana-county" },
  { name: "Lummox County", href: "/map/lummox-county" },
  { name: "Leonard County", href: "/map/leonard-county" },
];

// Vice City's districts in areas.yaml order; Little Cuba is unreached.
const DISTRICT_SHAPES: DistrictShape[] = [
  { reached: true, index: 0, name: "Bayside", href: "/map/bayside", badge: 0 },
  {
    reached: true,
    index: 1,
    name: "La Perle",
    href: "/map/la-perle",
    badge: 2,
  },
  { reached: true, index: 2, name: "Salton", href: "/map/salton", badge: 1 },
  {
    reached: true,
    index: 3,
    name: "Stockyard",
    href: "/map/stockyard",
    badge: 3,
  },
  {
    reached: true,
    index: 4,
    name: "Rockridge",
    href: "/map/rockridge",
    badge: 0,
  },
  { reached: false, index: 5 },
  {
    reached: true,
    index: 6,
    name: "Downtown Vice City",
    href: "/map/downtown-vice-city",
    badge: 4,
  },
  {
    reached: true,
    index: 7,
    name: "Vice Beach",
    href: "/map/vice-beach",
    badge: 1,
  },
];

function Specimen({
  name,
  children,
}: {
  name: string;
  children: React.ReactNode;
}) {
  return (
    <section className={styles.specimen}>
      <h2 className={styles.name}>{name}</h2>
      {children}
    </section>
  );
}

/** Every component, once. data-theme on the wrapper forces its theme. */
function Column({ theme }: { theme: "light" | "dark" }) {
  return (
    <div className={styles.column} data-theme={theme}>
      <p className={styles.caption}>{theme === "light" ? "Light" : "Dark"}</p>

      <Specimen name="PostcardHeader">
        <div className={styles.bleed}>
          <PostcardHeader
            eyebrow="Before you move on"
            title="Tourist Trap"
            subtitle="3 of 6 done"
            level={2}
          />
        </div>
      </Specimen>

      <Specimen name="ExitSign">
        <ExitSign exit={20} gateTitle="Tourist Trap" done={3} total={6} />
      </Specimen>

      <Specimen name="StatStrip">
        <StatStrip rows={[JASON, LUCIA]} />
      </Specimen>

      <Specimen name="StatRing">
        <div className={styles.rings}>
          <StatRing level={3} label="Strength" />
          <StatRing level={1} label="Cardio" />
          <StatRing level={0} label="Focus" />
        </div>
      </Specimen>

      <Specimen name="CategoryHeader">
        <CategoryHeader title="Vehicles" done={0} total={1} />
      </Specimen>

      <Specimen name="ChecklistRow">
        <ChecklistDemo
          rows={[
            {
              id: `${theme}-weights`,
              label: "Use Jason's back-deck gym while you have it",
              checked: true,
            },
            {
              id: `${theme}-cars`,
              label: "Drive the Ultimate Edition cars",
              checked: false,
              chips: <Chip variant="soon-lost">Soon lost</Chip>,
              tag: "Vice City",
            },
            {
              id: `${theme}-long`,
              label:
                "Collect every Ultimate Edition car from the Y Hotel garage",
              checked: false,
              chips: (
                <Chip variant="countdown">
                  {countdownLabel({ state: "open", missions: 2 })}
                </Chip>
              ),
              tag: "Leonida Keys",
            },
            {
              id: `${theme}-cash`,
              label: "Check what cash carries into Chapter 2",
              checked: false,
              chips: (
                <Chip variant="countdown">
                  {countdownLabel({ state: "open", missions: 3 })}
                </Chip>
              ),
            },
          ]}
        />
      </Specimen>

      <Specimen name="TrainingPlaceRow">
        <TrainingPlaceRow
          name="Muscle Sands"
          tag="Vice Beach"
          detail="Strength · Free"
        />
        <TrainingPlaceRow
          name="Starlet Motel pool weights"
          tag="Port Gellhorn"
          detail="Strength · Free"
          chips={
            <>
              <Chip variant="soon-lost">Soon lost</Chip>
              <Chip variant="countdown">
                {countdownLabel({ state: "open", missions: 2 })}
              </Chip>
            </>
          }
        />
      </Specimen>

      <Specimen name="PoiSpoiler">
        <PoiSpoiler
          name="The hidden radio"
          description="Tune the dial in the shack to hear it."
        />
      </Specimen>

      <Specimen name="Places">
        <CategoryHeader title="Landmarks" done={1} total={2} />
        <ChecklistDemo
          rows={[
            {
              id: `${theme}-poi-landmark`,
              label: "Vice Beach pier",
              checked: true,
              tag: "Vice City",
              description: "A quiet corner worth a look.",
            },
            {
              id: `${theme}-poi-viewpoint`,
              label: "Lighthouse lookout",
              checked: false,
              tag: "Leonida Keys",
              description: "The whole bay from the top.",
            },
          ]}
        />
        <CategoryHeader title="Easter eggs" done={1} total={2} />
        <ChecklistDemo
          rows={[
            {
              id: `${theme}-poi-egg`,
              label: "The hidden radio",
              checked: false,
              tag: "Port Gellhorn",
              ariaLabel: "Easter egg",
              spoiler: (
                <PoiSpoiler
                  name="The hidden radio"
                  description="Tune the dial in the shack to hear it."
                />
              ),
            },
            {
              id: `${theme}-poi-egg-found`,
              label: "The talking parrot",
              checked: true,
              tag: "Vice City",
              description: "Feed it a cracker.",
            },
          ]}
        />
        <LockedRow count={5} unlockMission="Welcome to Vice City" />
        <CategoryHeader title="Shops" count={2} />
        <TrainingPlaceRow
          name="Beach Threads"
          tag="Vice Beach"
          detail="Clothing"
        />
        <TrainingPlaceRow name="Gun Den" tag="Vice City" detail="Weapons" />
      </Specimen>

      <Specimen name="Area sheet Places">
        <CategoryHeader title="Places" done={1} total={4} />
        <TrainingPlaceRow
          name="Starlet Motel pool weights"
          detail="Training · Strength · Free"
        />
        <TrainingPlaceRow
          name="Thrift store on the boardwalk"
          detail="Shop · Clothing"
        />
        <ChecklistDemo
          rows={[
            {
              id: `${theme}-sheet-landmark`,
              label: "The giant crab sign",
              checked: true,
              description: "Landmark",
            },
            {
              id: `${theme}-sheet-egg`,
              label: "The hidden radio",
              checked: false,
              ariaLabel: "Easter egg",
              spoiler: (
                <PoiSpoiler
                  name="The hidden radio"
                  description="Tune the dial in the shack to hear it."
                />
              ),
            },
          ]}
        />
      </Specimen>

      <Specimen name="Stats how-to">
        <CategoryHeader title="How stats rise" />
        <StatRule
          stat="Focus"
          line="Focus rises from range challenges. It never slips."
        />
        <CategoryHeader title="Where to train" count={1} />
        <TrainingPlaceRow
          name="Ajax Gym"
          tag="Vice City"
          detail="Strength · $1,800"
        />
        <LockedRow count={8} unlockMission="Welcome to Vice City" />
        <CategoryHeader title="Fitness challenges" done={1} total={2} />
        <ChecklistDemo
          rows={[
            {
              id: `${theme}-foot-travel`,
              label: "Foot Travel: Go 5 miles on your own two feet",
              checked: true,
            },
            {
              id: `${theme}-pro-cyclist`,
              label: "Pro Cyclist: Ride a bike for 15 miles",
              checked: false,
            },
          ]}
        />
        <LockedRow count={2} unlockMission="Welcome to Vice City" />
      </Specimen>

      <Specimen name="TrophyRow">
        <TrophyDemo
          rows={[
            {
              id: `${theme}-trophy-earned`,
              name: "Just Like Paradise",
              grade: "Bronze",
              requirement: "Play through the second story mission.",
              checked: true,
              linked: null,
              href: null,
            },
            {
              id: `${theme}-trophy-linked`,
              name: "Don't Touch My Deck",
              grade: "Silver",
              requirement: "Complete the card sets.",
              checked: false,
              linked: { done: 1, total: 2 },
              href: "/more/trophies/dont-touch-my-deck",
            },
            {
              id: `${theme}-trophy-plain`,
              name: "Positive Mental Attitude",
              grade: "Bronze",
              requirement: "Meditate at every spot on the map.",
              checked: false,
              linked: null,
              href: null,
            },
          ]}
        />
      </Specimen>

      <Specimen name="Trophies">
        <CategoryHeader title="Side jobs" done={0} total={2} />
        <TrophyDemo
          rows={[
            {
              id: `${theme}-side-bowling`,
              name: "Let's Go Bowling",
              grade: "Bronze",
              requirement: "Take every valuable from the Kingpin job.",
              checked: false,
              linked: { done: 0, total: 1 },
              href: "/more/trophies/lets-go-bowling",
            },
            {
              id: `${theme}-side-strangers`,
              name: "Strangers & Freaks",
              grade: "Silver",
              requirement: "Finish every stranger strand.",
              checked: false,
              linked: null,
              href: null,
            },
          ]}
        />
        <LockedRow count={4} unlockMission="Afternoon Delight" />
        <CategoryHeader title="Collectibles" done={1} total={2} />
        <ChecklistDemo
          rows={[
            {
              id: `${theme}-detail-cards`,
              label: "Collect the 3 cards and 2 magazines in the motel",
              checked: true,
              tag: "Port Gellhorn",
            },
            {
              id: `${theme}-detail-more`,
              label: "Collect the cards",
              checked: false,
            },
          ]}
        />
        <LockedRow count={1} unlockMission="Afternoon Delight" kind="counts" />
      </Specimen>

      <Specimen name="CounterRow">
        <CategoryHeader title="Collections" done={1} total={3} />
        <CounterDemo
          rows={[
            {
              id: `${theme}-waink`,
              name: "WAiNK locations",
              found: 37,
              total: 108,
              at100: false,
              completionTarget: 100,
              trophy: { name: "You WAiNKer!", target: 100 },
              ticks: { completion: 100, trophy: 100 },
              complete: false,
              oldCount: null,
              href: null,
            },
            {
              id: `${theme}-cards`,
              name: "Trading cards",
              found: 212,
              total: 480,
              at100: false,
              completionTarget: 420,
              trophy: null,
              ticks: { completion: 420, trophy: null },
              complete: false,
              oldCount: null,
              href: null,
            },
            {
              id: `${theme}-meditation`,
              name: "Meditation spots",
              found: 4,
              total: 18,
              at100: false,
              completionTarget: null,
              trophy: { name: "Positive Mental Attitude", target: 18 },
              ticks: { completion: null, trophy: null },
              complete: false,
              oldCount: null,
              href: null,
            },
            {
              id: `${theme}-flamingos`,
              name: "Cocaine flamingos",
              found: 125,
              total: 125,
              at100: true,
              completionTarget: 100,
              trophy: null,
              ticks: { completion: 100, trophy: null },
              complete: false,
              oldCount: null,
              href: null,
            },
            {
              id: `${theme}-murals`,
              name: "Ahol street art",
              found: 0,
              total: 112,
              at100: false,
              completionTarget: null,
              trophy: null,
              ticks: { completion: null, trophy: null },
              complete: false,
              oldCount: null,
              href: null,
            },
            {
              id: `${theme}-underwater`,
              name: "Underwater discoveries",
              found: 12,
              total: 33,
              at100: false,
              completionTarget: null,
              trophy: null,
              ticks: { completion: null, trophy: null },
              complete: true,
              oldCount: 20,
              href: "/more/collections/underwater-discoveries",
            },
            {
              id: `${theme}-kenton`,
              name: "Kenton sets",
              found: 3,
              total: 7,
              at100: false,
              completionTarget: 5,
              trophy: null,
              ticks: { completion: 5, trophy: null },
              complete: false,
              oldCount: null,
              href: "/more/collections/kenton-sets",
            },
          ]}
        />
        <LockedRow count={3} unlockMission="Afternoon Delight" kind="sets" />
        <LockedRow count={2} unlockMission="Afternoon Delight" kind="spots" />
        <LockedRow count={1} unlockMission="Afternoon Delight" kind="spots" />
        <LockedRow count={1} unlockMission="Afternoon Delight" kind="sets" />
      </Specimen>

      <Specimen name="NavRow">
        <CategoryHeader title="Districts" count={2} />
        <NavRow href="/map/stockyard" name="Stockyard" badge={3} />
        <NavRow href="/map/vice-beach" name="Vice Beach" badge={0} />
        <NavRow
          href="/more/collections"
          name="Collections"
          badge={0}
          subtitle="2 of 6 sets at 100%"
        />
      </Specimen>

      <Specimen name="StakesBlock">
        <StakesBlock
          badge="Before Sunset"
          heading="Reach level 3 first"
          lines={STAKES_LINES}
        />
      </Specimen>

      <Specimen name="MeterStrip">
        <MeterStrip levels={METER_LEVELS} />
      </Specimen>

      <Specimen name="TierIcon">
        <div className={styles.tiers}>
          {TIERS.map(({ tier, name }) => (
            <span key={tier} className={styles.tier}>
              <TierIcon tier={tier} />
              {name}
            </span>
          ))}
        </div>
      </Specimen>

      <Specimen name="Romance">
        <StakesBlock
          badge="Before Sunset"
          heading="Reach level 3 first"
          lines={STAKES_LINES.slice(0, 1)}
        />
        <MeterStrip levels={METER_LEVELS} />
        <CategoryHeader title="Relationship rows" done={1} total={2} />
        <ChecklistDemo
          rows={[
            {
              id: `${theme}-romance-before-sunset`,
              label: "Get your relationship to level 3 before Sunset",
              checked: false,
              chips: <Chip variant="soon-lost">Soon lost</Chip>,
            },
            {
              id: `${theme}-romance-building`,
              label: "Build your relationship with Lucia",
              checked: true,
            },
          ]}
        />
        <LockedRow count={1} unlockMission="Ocean Beach" />
      </Specimen>

      <Specimen name="SearchField">
        <SearchField />
        <SearchField q="keys" />
      </Specimen>

      <Specimen name="Chip">
        <div className={styles.chips}>
          <Chip variant="soon-lost">Soon lost</Chip>
          <Chip variant="tip">Tip</Chip>
          <Chip variant="countdown">
            {countdownLabel({ state: "open", missions: 3 })}
          </Chip>
        </div>
      </Specimen>

      <Specimen name="LockedRow">
        <LockedRow count={4} unlockMission="Day Release" />
      </Specimen>

      <Specimen name="ProgressBar">
        <ProgressBar done={3} total={6} label="3 of 6 done" />
      </Specimen>

      <Specimen name="PrimaryButton">
        <PrimaryButton>Mark mission done</PrimaryButton>
      </Specimen>

      <Specimen name="Schematic">
        <Schematic counties={SCHEMATIC_COUNTIES} regions={SCHEMATIC_REGIONS} />
      </Specimen>

      <Specimen name="DistrictMap">
        <DistrictMap name="Vice City" shapes={DISTRICT_SHAPES} />
      </Specimen>

      <Specimen name="TabBar">
        <TabBar active="map" />
      </Specimen>
    </div>
  );
}

export default function ComponentsPage() {
  return (
    <main className={styles.page}>
      <h1 className={styles.heading}>Components</h1>
      <p className={styles.lede}>
        Every component at 375px, light on the left and dark on the right. Each
        column forces its theme with data-theme.
      </p>
      <div className={styles.columns}>
        <Column theme="light" />
        <Column theme="dark" />
      </div>
    </main>
  );
}
