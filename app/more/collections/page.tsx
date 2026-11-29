import { redirect } from "next/navigation";
import { CategoryHeader } from "@/components/CategoryHeader/CategoryHeader";
import { CounterRow } from "@/components/CounterRow/CounterRow";
import { GateStamp } from "@/components/GateStamp/GateStamp";
import { LockedRow } from "@/components/LockedRow/LockedRow";
import { PostcardHeader } from "@/components/PostcardHeader/PostcardHeader";
import { TabBar } from "@/components/TabBar/TabBar";
import { collectionsView } from "@/lib/collections";
import { getCurated, getRepository } from "@/lib/server/data";
import { requestProgress } from "@/lib/server/request";
import { setCollectibleCount } from "./actions";
import styles from "./page.module.css";

// Reads the database per request; build has no DATABASE_PATH.
export const dynamic = "force-dynamic";

/**
 * The Collections screen (ADR 0016). A set past the current mission is only a
 * count in its group's LockedRow, and the counts are over visible sets, so the
 * header never gives the total of all sets early. The tab title stays the app
 * default and never names a set.
 */
export default function Collections() {
  const repo = getRepository();
  const { currentMission } = requestProgress();
  if (currentMission === null) redirect("/onboarding");

  const { header, groups } = collectionsView(
    getCurated(),
    currentMission,
    repo.collectibleCounts(),
  );

  return (
    <div className={styles.frame}>
      <GateStamp />
      <PostcardHeader
        eyebrow="More"
        title="Collections"
        subtitle={
          header.visible > 0
            ? `${header.at100} of ${header.visible} sets at 100%`
            : undefined
        }
      />
      <main className={styles.main}>
        {groups.map((group) => (
          <section key={group.group} aria-label={group.title}>
            {/* No "0/0" for a group with no visible set: its LockedRow is all it has. */}
            {group.visible > 0 ? (
              <CategoryHeader
                title={group.title}
                done={group.at100}
                total={group.visible}
              />
            ) : (
              <CategoryHeader title={group.title} />
            )}
            {group.rows.map((row) => (
              <CounterRow key={row.id} {...row} action={setCollectibleCount} />
            ))}
            {group.locked ? (
              <LockedRow
                count={group.locked.count}
                unlockMission={group.locked.unlockTitle}
                kind="sets"
              />
            ) : null}
          </section>
        ))}
      </main>
      <TabBar active="more" />
    </div>
  );
}
