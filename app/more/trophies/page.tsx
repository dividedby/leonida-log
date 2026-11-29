import { redirect } from "next/navigation";
import { CategoryHeader } from "@/components/CategoryHeader/CategoryHeader";
import { GateStamp } from "@/components/GateStamp/GateStamp";
import { LockedRow } from "@/components/LockedRow/LockedRow";
import { PostcardHeader } from "@/components/PostcardHeader/PostcardHeader";
import { TabBar } from "@/components/TabBar/TabBar";
import { TrophyRow } from "@/components/TrophyRow/TrophyRow";
import { getCurated, getRepository } from "@/lib/server/data";
import { requestProgress } from "@/lib/server/request";
import { trophiesView } from "@/lib/trophies";
import { setItemChecked } from "../../actions";
import styles from "./page.module.css";

// Reads the database per request; build has no DATABASE_PATH.
export const dynamic = "force-dynamic";

/**
 * The trophy list (ADR 0014). A trophy past the current mission is only a
 * count in its section's LockedRow, so the header counts visible trophies
 * too. Earned is a manual tick.
 */
export default function Trophies() {
  const repo = getRepository();
  const { currentMission } = requestProgress();
  if (currentMission === null) redirect("/onboarding");

  const { header, sections } = trophiesView(
    getCurated(),
    currentMission,
    repo.checkedItemIds(),
  );

  return (
    <div className={styles.frame}>
      <GateStamp />
      <PostcardHeader
        eyebrow="More"
        title="Trophies"
        subtitle={`${header.earned} of ${header.visible} earned so far`}
      />
      <main className={styles.main}>
        {sections.map((section) => (
          <section key={section.kind} aria-label={section.title}>
            <CategoryHeader
              title={section.title}
              done={section.done}
              total={section.total}
            />
            {section.rows.map((row) => (
              <TrophyRow key={row.id} {...row} action={setItemChecked} />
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
