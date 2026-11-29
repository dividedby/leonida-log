import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CategoryHeader } from "@/components/CategoryHeader/CategoryHeader";
import { DistrictMap } from "@/components/Schematic/DistrictMap";
import { GateStamp } from "@/components/GateStamp/GateStamp";
import { NavRow } from "@/components/NavRow/NavRow";
import { PostcardHeader } from "@/components/PostcardHeader/PostcardHeader";
import { TabBar } from "@/components/TabBar/TabBar";
import { areaSheet, type SheetLink } from "@/lib/map";
import { getCurated, getRepository } from "@/lib/server/data";
import { requestProgress } from "@/lib/server/request";
import { SectionRows } from "../../SectionRows";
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
  const { currentMission } = requestProgress();
  if (currentMission === null) redirect("/onboarding");

  const sheet = areaSheet(
    getCurated(),
    currentMission,
    repo.checkedItemIds(),
    area,
  );
  if (sheet === null) notFound();

  return (
    <div className={styles.frame}>
      <GateStamp />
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
        {sheet.kind === "county" ? (
          <LinkGroup title="Towns" links={sheet.towns} />
        ) : null}
      </main>
      <TabBar active="map" />
    </div>
  );
}
