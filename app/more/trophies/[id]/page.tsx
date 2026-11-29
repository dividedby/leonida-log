import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChecklistRow } from "@/components/ChecklistRow/ChecklistRow";
import { GateStamp } from "@/components/GateStamp/GateStamp";
import { LockedRow } from "@/components/LockedRow/LockedRow";
import { PostcardHeader } from "@/components/PostcardHeader/PostcardHeader";
import { TabBar } from "@/components/TabBar/TabBar";
import { getCurated, getRepository } from "@/lib/server/data";
import { requestProgress } from "@/lib/server/request";
import { trophyDetail } from "@/lib/trophies";
import { setItemChecked } from "../../../actions";
import { SectionRows } from "../../../SectionRows";
import styles from "./page.module.css";

// Reads the database per request; build has no DATABASE_PATH.
export const dynamic = "force-dynamic";

/**
 * Detail page for one trophy (ADR 0014). A hidden or unknown id is the same
 * generic 404 as an item's detail page, so the route says nothing about a
 * trophy past the current mission (ADR 0002); the tab title stays the app's
 * default for the same reason.
 */
export default async function TrophyDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const repo = getRepository();
  const { currentMission } = requestProgress();
  if (currentMission === null) redirect("/onboarding");

  const detail = trophyDetail(
    getCurated(),
    currentMission,
    repo.checkedItemIds(),
    id,
  );
  if (detail === null) notFound();

  return (
    <div className={styles.frame}>
      <GateStamp />
      <PostcardHeader
        eyebrow="Trophies"
        title={detail.name}
        subtitle={
          detail.linked
            ? `${detail.grade} · ${detail.linked.done} of ${detail.linked.total} linked done`
            : detail.grade
        }
      />
      <main className={styles.main}>
        <Link className={styles.back} href="/more/trophies">
          Back to trophies
        </Link>
        <p className={styles.requirement}>{detail.requirement}</p>
        <ChecklistRow
          id={detail.id}
          label="Earned"
          checked={detail.checked}
          action={setItemChecked}
        />
        {detail.groups.map((group) => (
          <SectionRows key={group.key} section={group} />
        ))}
        {detail.lockedLinks ? (
          <LockedRow
            count={detail.lockedLinks.count}
            unlockMission={detail.lockedLinks.unlockTitle}
            kind="counts"
          />
        ) : null}
        {detail.sources.length > 0 ? (
          <section>
            <h2 className={styles.heading}>Sources</h2>
            <ul className={styles.sources}>
              {detail.sources.map((source) => (
                <li key={source.url}>
                  <a
                    className={styles.source}
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {source.title}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </main>
      <TabBar active="more" />
    </div>
  );
}
