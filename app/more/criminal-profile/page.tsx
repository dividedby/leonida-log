import { redirect } from "next/navigation";
import { PostcardHeader } from "@/components/PostcardHeader/PostcardHeader";
import { TabBar } from "@/components/TabBar/TabBar";
import { TierIcon } from "@/components/TierIcon/TierIcon";
import { profileView } from "@/lib/criminal-profile";
import { getCurated, getRepository } from "@/lib/server/data";
import styles from "./page.module.css";

// Reads the database per request; build has no DATABASE_PATH.
export const dynamic = "force-dynamic";

/**
 * The Criminal profile screen (ADR 0019): the five tiers in order, guidance
 * only, nothing stored and no ending requirements. Before the first tier shows
 * there is nothing to render, so the visitor goes back to More. The tab title
 * stays the app default and names nothing.
 */
export default function CriminalProfile() {
  const repo = getRepository();
  const { currentMission } = repo.getProgress();
  if (currentMission === null) redirect("/onboarding");

  const view = profileView(getCurated(), currentMission);
  if (view === null) redirect("/more");

  return (
    <div className={styles.frame}>
      <PostcardHeader
        eyebrow="More"
        title="Criminal profile"
        subtitle="Jason and Lucia each have one"
      />
      <main className={styles.main}>
        <p className={styles.note}>
          Your actions move each character&apos;s profile on their own. Check it
          in the pause menu.
        </p>
        <ol className={styles.tiers}>
          {view.tiers.map((tier) => (
            <li key={tier.tier} className={styles.tier}>
              <h2 className={styles.name}>
                <TierIcon tier={tier.number as 1 | 2 | 3 | 4 | 5} />
                {tier.tier}
                <small className={styles.number}>{tier.number} of 5</small>
              </h2>
              <p className={styles.moves}>{tier.moves}</p>
              <p className={styles.effects}>{tier.effects}</p>
            </li>
          ))}
        </ol>
      </main>
      <TabBar active="more" />
    </div>
  );
}
