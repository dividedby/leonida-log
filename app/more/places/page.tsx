import { redirect } from "next/navigation";
import { CategoryHeader } from "@/components/CategoryHeader/CategoryHeader";
import { ChecklistRow } from "@/components/ChecklistRow/ChecklistRow";
import { Chip } from "@/components/Chip/Chip";
import { LockedRow } from "@/components/LockedRow/LockedRow";
import { PoiSpoiler } from "@/components/PoiSpoiler/PoiSpoiler";
import { PostcardHeader } from "@/components/PostcardHeader/PostcardHeader";
import { TabBar } from "@/components/TabBar/TabBar";
import { TrainingPlaceRow } from "@/components/TrainingPlaceRow/TrainingPlaceRow";
import type { ChipSpec } from "@/lib/home";
import { placesFoundLabel, placesView } from "@/lib/places";
import { getCurated, getRepository } from "@/lib/server/data";
import { setPoiFound } from "./actions";
import styles from "./page.module.css";

// Reads the database per request; build has no DATABASE_PATH.
export const dynamic = "force-dynamic";

function chipNodes(chips: ChipSpec[]) {
  return chips.length === 0 ? undefined : (
    <>
      {chips.map((chip) => (
        <Chip key={chip.variant} variant={chip.variant}>
          {chip.text}
        </Chip>
      ))}
    </>
  );
}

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
            {section.rows.map((row) =>
              row.found === undefined ? (
                <TrainingPlaceRow
                  key={row.id}
                  name={row.name}
                  tag={row.area?.name}
                  detail={row.detail ?? ""}
                  chips={chipNodes(row.chips)}
                />
              ) : (
                <ChecklistRow
                  key={row.id}
                  id={row.id}
                  label={row.name}
                  checked={row.found}
                  tag={row.area?.name}
                  chips={chipNodes(row.chips)}
                  action={setPoiFound}
                  ariaLabel={row.spoilered ? row.accessibleName : undefined}
                  description={row.spoilered ? undefined : row.description}
                  spoiler={
                    row.spoilered ? (
                      <PoiSpoiler
                        name={row.name}
                        description={row.description}
                      />
                    ) : undefined
                  }
                />
              ),
            )}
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
