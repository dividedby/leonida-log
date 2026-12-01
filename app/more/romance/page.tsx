import { redirect } from "next/navigation";
import { LockedRow } from "@/components/LockedRow/LockedRow";
import { MeterStrip } from "@/components/MeterStrip/MeterStrip";
import { PostcardHeader } from "@/components/PostcardHeader/PostcardHeader";
import { StakesBlock } from "@/components/StakesBlock/StakesBlock";
import { TabBar } from "@/components/TabBar/TabBar";
import { romanceView } from "@/lib/romance";
import { getCurated, getRepository } from "@/lib/server/data";
import { SectionRows } from "../../SectionRows";
import styles from "./page.module.css";

// Reads the database per request; build has no DATABASE_PATH.
export const dynamic = "force-dynamic";

/**
 * The Romance screen (ADR 0019): guidance only, nothing is stored, so no level
 * is marked as the player's. Before the first level shows there is nothing to
 * render, so the visitor goes back to More. The tab title stays the app
 * default and names nothing.
 */
export default function Romance() {
  const repo = getRepository();
  const { currentMission } = repo.getProgress();
  if (currentMission === null) redirect("/onboarding");

  const view = romanceView(getCurated(), currentMission, repo.checkedItemIds());
  if (view === null) redirect("/more");

  return (
    <div className={styles.frame}>
      <PostcardHeader
        eyebrow="More"
        title="Romance"
        subtitle="Jason and Lucia"
      />
      <main className={styles.main}>
        {view.stakes ? (
          <StakesBlock
            badge={view.stakes.badge}
            heading={view.stakes.heading}
            lines={view.stakes.lines}
          />
        ) : null}
        <section className={styles.card} aria-labelledby="levels-heading">
          <h2 id="levels-heading" className={styles.cardTitle}>
            Four levels
          </h2>
          <MeterStrip levels={view.levels} />
          <p className={styles.note}>Check yours in the Jason & Lucia menu.</p>
        </section>
        <div>
          {view.rows ? <SectionRows section={view.rows} /> : null}
          {view.locked ? (
            <LockedRow
              count={view.locked.count}
              unlockMission={view.locked.unlockTitle}
            />
          ) : null}
        </div>
        {view.raises.length > 0 || view.lowers.length > 0 ? (
          <div className={styles.two}>
            <MoveList title="Raises it" items={view.raises} />
            <MoveList title="Lowers it" items={view.lowers} />
          </div>
        ) : null}
      </main>
      <TabBar active="more" />
    </div>
  );
}

function MoveList({ title, items }: { title: string; items: string[] }) {
  return (
    <section>
      <h2 className={styles.moveTitle}>{title}</h2>
      <ul className={styles.moves}>
        {items.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
    </section>
  );
}
