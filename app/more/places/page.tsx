import { redirect } from "next/navigation";
import { CategoryHeader } from "@/components/CategoryHeader/CategoryHeader";
import { LockedRow } from "@/components/LockedRow/LockedRow";
import { PostcardHeader } from "@/components/PostcardHeader/PostcardHeader";
import { TabBar } from "@/components/TabBar/TabBar";
import { placesFoundLabel, placesView } from "@/lib/places";
import { getCurated, getRepository } from "@/lib/server/data";
import { PlaceRow } from "../../PlaceRows";
import styles from "./page.module.css";

// Reads the database per request; build has no DATABASE_PATH.
export const dynamic = "force-dynamic";

/**
 * The Places screen (ADR 0018). A POI past the current mission is only a
 * count in its section's LockedRow, and the counts are over visible POIs, so
 * the header never gives the total of all discovery POIs early. The tab title
 * stays the app default and never names a POI.
 */
export default function Places() {
  const repo = getRepository();
  const { currentMission, spoilerMode } = repo.getProgress();
  if (currentMission === null) redirect("/onboarding");

  const { header, sections } = placesView(
    getCurated(),
    currentMission,
    repo.poiVisits(),
    spoilerMode,
  );

  return (
    <div className={styles.frame}>
      <PostcardHeader
        eyebrow="More"
        title="Places"
        subtitle={placesFoundLabel(header)}
      />
      <main className={styles.main}>
        {sections.map((section) => (
          <section key={section.kind} aria-label={section.title}>
            {/* No "0/0" for a section with no visible POI: its LockedRow is all it has. */}
            {section.visible === 0 ? (
              <CategoryHeader title={section.title} />
            ) : section.found === undefined ? (
              <CategoryHeader title={section.title} count={section.visible} />
            ) : (
              <CategoryHeader
                title={section.title}
                done={section.found}
                total={section.visible}
              />
            )}
            {section.rows.map((row) => (
              <PlaceRow key={row.id} row={row} />
            ))}
            {section.locked ? (
              <LockedRow
                count={section.locked.count}
                unlockMission={section.locked.unlockTitle}
              />
            ) : null}
          </section>
        ))}
      </main>
      <TabBar active="more" />
    </div>
  );
}
