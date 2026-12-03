import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CategoryHeader } from "@/components/CategoryHeader/CategoryHeader";
import { DistrictMap } from "@/components/Schematic/DistrictMap";
import { NavRow } from "@/components/NavRow/NavRow";
import { PostcardHeader } from "@/components/PostcardHeader/PostcardHeader";
import { TabBar } from "@/components/TabBar/TabBar";
import { areaSheet, type SheetLink } from "@/lib/map";
import { areaPlacesView } from "@/lib/places";
import { getCurated, getRepository } from "@/lib/server/data";
import { areaSpotGroups } from "@/lib/spots";
import { PlaceRow } from "../../PlaceRows";
import { SectionRows } from "../../SectionRows";
import { SpotSetSection } from "../../SpotRows";
import styles from "../page.module.css";

// Reads the database per request; build has no DATABASE_PATH.
export const dynamic = "force-dynamic";

/** A group of NavRows (Regions, Districts, Towns); nothing when empty. */
function LinkGroup({ title, links }: { title: string; links: SheetLink[] }) {
  if (links.length === 0) return null;
  return (
    <section aria-label={title}>
      <CategoryHeader title={title} count={links.length} />
      {links.map((link) => (
        <NavRow key={link.href} {...link} />
      ))}
    </section>
  );
}

/**
 * The sheet for one county, region or district. A hidden or unknown slug is the same
 * 404, so the route says nothing about areas past the current mission (ADR
 * 0010); the tab title stays the app's default for the same reason.
 */
export default async function AreaScreen({
  params,
}: {
  params: Promise<{ area: string }>;
}) {
  const { area } = await params;
  const repo = getRepository();
  const { currentMission, spoilerMode } = repo.getProgress();
  if (currentMission === null) redirect("/onboarding");

  const curated = getCurated();
  const sheet = areaSheet(curated, currentMission, repo.checkedItemIds(), area);
  if (sheet === null) notFound();
  const places = areaPlacesView(
    curated,
    currentMission,
    area,
    repo.poiVisits(),
    spoilerMode,
  );
  // Collectible spots (ADR 0023): visible ones only, with no LockedRow or hidden count.
  const spotSets = areaSpotGroups(
    curated,
    currentMission,
    area,
    repo.checkedItemIds(),
  );

  return (
    <div className={styles.frame}>
      <PostcardHeader
        eyebrow={sheet.parent ? `Map · ${sheet.parent}` : "Map"}
        title={sheet.header.name}
        subtitle={
          sheet.kind === "county" ? "Regions and towns" : sheet.header.subtitle
        }
      />
      <main className={styles.main}>
        <Link className={styles.back} href={sheet.back.href}>
          {sheet.back.label}
        </Link>
        {sheet.kind === "county" ? (
          <LinkGroup title="Regions" links={sheet.regions} />
        ) : null}
        {sheet.kind === "region" && sheet.districtMap ? (
          <DistrictMap name={sheet.header.name} shapes={sheet.districtMap} />
        ) : null}
        {sheet.kind === "region" ? (
          <LinkGroup title="Districts" links={sheet.districts} />
        ) : null}
        {sheet.sections.map((section) => (
          <SectionRows key={section.key} section={section} hideTagFor={area} />
        ))}
        {places ? (
          <section aria-label="Places">
            <CategoryHeader
              title="Places"
              done={places.found}
              total={places.total}
            />
            {places.rows.map((row) => (
              <PlaceRow key={row.id} row={row} sheet />
            ))}
          </section>
        ) : null}
        {spotSets.map((group) => (
          <SpotSetSection key={group.id} group={group} />
        ))}
        {sheet.kind === "county" ? (
          <LinkGroup title="Towns" links={sheet.towns} />
        ) : null}
      </main>
      <TabBar active="map" />
    </div>
  );
}
