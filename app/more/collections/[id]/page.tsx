import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CategoryHeader } from "@/components/CategoryHeader/CategoryHeader";
import { CounterRow } from "@/components/CounterRow/CounterRow";
import { LockedRow } from "@/components/LockedRow/LockedRow";
import { PostcardHeader } from "@/components/PostcardHeader/PostcardHeader";
import { TabBar } from "@/components/TabBar/TabBar";
import { setPageView } from "@/lib/collections";
import { getCurated, getRepository } from "@/lib/server/data";
import { SpotRow } from "../../../SpotRows";
import { setCollectibleCount } from "../actions";
import styles from "./page.module.css";

// Reads the database per request; build has no DATABASE_PATH.
export const dynamic = "force-dynamic";

/**
 * The page of one collectible set (ADR 0023): its count bar (read-only once
 * the set is complete; the hero already names the set and says the count), then
 * its visible spots by section or area, each tickable, and one LockedRow for
 * the hidden ones. A hidden, unknown or spot-less set is the same
 * generic 404, so the route says nothing about a set past the current mission
 * (ADR 0002); the tab title stays the app's default for the same reason.
 */
export default async function SetPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const repo = getRepository();
  const { currentMission } = repo.getProgress();
  if (currentMission === null) redirect("/onboarding");

  const view = setPageView(
    getCurated(),
    currentMission,
    repo.checkedItemIds(),
    repo.collectibleCounts(),
    id,
  );
  if (view === null) notFound();
  const { counter } = view;

  return (
    <div className={styles.frame}>
      <PostcardHeader
        eyebrow="Collections"
        title={view.name}
        subtitle={view.subtitle}
      />
      <main className={styles.main}>
        <Link className={styles.back} href="/more/collections">
          Back to collections
        </Link>
        <CounterRow
          {...counter}
          href={null}
          showName={false}
          action={setCollectibleCount}
        />
        {counter.oldCount !== null ? (
          <p className={styles.note}>
            You had counted {counter.oldCount} before spots were listed.
          </p>
        ) : null}
        {counter.complete ? null : (
          <p className={styles.note}>
            More spots are on the way. Keep the count by hand until the list is
            complete.
          </p>
        )}
        {view.groups.map((group) => (
          <section key={group.key} aria-label={group.title}>
            <CategoryHeader
              title={group.title}
              done={group.done}
              total={group.total}
            />
            {group.rows.map((row) => (
              <SpotRow key={row.id} row={row} />
            ))}
          </section>
        ))}
        {view.locked ? (
          <LockedRow
            count={view.locked.count}
            unlockMission={view.locked.unlockTitle}
            kind="spots"
          />
        ) : null}
      </main>
      <TabBar active="more" />
    </div>
  );
}
