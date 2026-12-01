import Link from "next/link";
import { redirect } from "next/navigation";
import { NavRow } from "@/components/NavRow/NavRow";
import { PostcardHeader } from "@/components/PostcardHeader/PostcardHeader";
import { TabBar } from "@/components/TabBar/TabBar";
import { collectionsView, setsAt100Label } from "@/lib/collections";
import { moreView } from "@/lib/more";
import { placesFoundLabel, placesView } from "@/lib/places";
import { getCurated, getRepository } from "@/lib/server/data";
import { setTheme } from "./actions";
import styles from "./page.module.css";

// Reads the database per request; build has no DATABASE_PATH.
export const dynamic = "force-dynamic";

export default function More() {
  const { currentMission, theme } = getRepository().getProgress();
  if (currentMission === null) redirect("/onboarding");

  const curated = getCurated();
  const view = moreView(curated, currentMission, theme);
  // Visible sets only, so the total of all sets never shows early (ADR 0016).
  const collections = collectionsView(
    curated,
    currentMission,
    getRepository().collectibleCounts(),
  ).header;
  // Visible discovery POIs only, for the same reason (ADR 0018).
  const places = placesView(
    curated,
    currentMission,
    getRepository().poiVisits(),
  ).header;

  return (
    <div className={styles.frame}>
      <PostcardHeader title="More" />
      <main className={styles.main}>
        <section aria-labelledby="story-heading">
          <h2 id="story-heading" className={styles.heading}>
            Story position
          </h2>
          <p className={styles.eyebrow}>{view.story.eyebrow}</p>
          <p className={styles.mission}>{view.story.title}</p>
          <p className={styles.muted}>
            Mission {view.story.position.number} of {view.story.position.total}
          </p>
          <Link className={styles.link} href="/onboarding">
            Change story position
          </Link>
        </section>
        {/* No count: earned or total trophies could reveal the 55 early (ADR 0014). */}
        <NavRow href="/more/trophies" name="Trophies" badge={0} />
        <NavRow
          href="/more/collections"
          name="Collections"
          badge={0}
          subtitle={setsAt100Label(collections)}
        />
        <NavRow
          href="/more/places"
          name="Places"
          badge={0}
          subtitle={placesFoundLabel(places)}
        />
        {/* Only once the screen has something to show; nothing is stored, so the subtitles are fixed. */}
        {view.guidance.map((row) => (
          <NavRow
            key={row.href}
            href={row.href}
            name={row.title}
            badge={0}
            subtitle={row.subtitle}
          />
        ))}
        <section aria-labelledby="settings-heading">
          <h2 id="settings-heading" className={styles.heading}>
            Settings
          </h2>
          <form action={setTheme} className={styles.theme}>
            <span id="theme-label" className={styles.themeLabel}>
              Theme
            </span>
            <div
              className={styles.options}
              role="group"
              aria-labelledby="theme-label"
            >
              {view.theme.map((option) => (
                <button
                  key={option.value}
                  type="submit"
                  name="theme"
                  value={option.value}
                  className={
                    option.selected
                      ? `${styles.option} ${styles.selected}`
                      : styles.option
                  }
                  aria-pressed={option.selected}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </form>
          <p className={styles.muted}>{view.spoilers}</p>
        </section>
      </main>
      <TabBar active="more" />
    </div>
  );
}
