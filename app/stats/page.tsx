import { redirect } from "next/navigation";
import { CategoryHeader } from "@/components/CategoryHeader/CategoryHeader";
import { ChecklistRow } from "@/components/ChecklistRow/ChecklistRow";
import { Chip } from "@/components/Chip/Chip";
import { LockedRow } from "@/components/LockedRow/LockedRow";
import { PostcardHeader } from "@/components/PostcardHeader/PostcardHeader";
import { StatRing } from "@/components/StatRing/StatRing";
import { TabBar } from "@/components/TabBar/TabBar";
import { TrainingPlaceRow } from "@/components/TrainingPlaceRow/TrainingPlaceRow";
import type { LockedRow as LockedSummary } from "@/lib/gates";
import { getCurated, getRepository } from "@/lib/server/data";
import { MAX_STAT_LEVEL } from "@/lib/stat-level";
import { statsHowTo, statsView } from "@/lib/stats";
import { setItemChecked } from "../actions";
import { setStatLevel } from "./actions";
import styles from "./page.module.css";

// Reads the database per request; build has no DATABASE_PATH.
export const dynamic = "force-dynamic";

/** A section's closing "N more unlock after {mission}"; nothing when none are hidden. */
function Locked({ locked }: { locked: LockedSummary | null }) {
  return locked ? (
    <LockedRow count={locked.count} unlockMission={locked.unlockTitle} />
  ) : null;
}

/**
 * Levels are set by hand (ADR 0009). Tapping a ring opens its 0-4 picker, a
 * native `<details>` with one form per level, so it needs no client JS. A
 * level change gives the `<details>` a new key, which closes it again.
 */
export default function Stats() {
  const repo = getRepository();
  const { currentMission } = repo.getProgress();
  if (currentMission === null) redirect("/onboarding");

  const cards = statsView(repo.getStatLevels());
  const howTo = statsHowTo(getCurated(), currentMission, repo.checkedItemIds());

  return (
    <div className={styles.frame}>
      <PostcardHeader
        title="Stats"
        subtitle={`Max level is ${MAX_STAT_LEVEL}`}
      />
      <main className={styles.main}>
        {cards.map((card) => (
          <section
            key={card.character}
            className={styles.card}
            aria-labelledby={`${card.character}-heading`}
          >
            <h2 id={`${card.character}-heading`} className={styles.name}>
              {card.name}
            </h2>
            <div className={styles.rings}>
              {card.stats.map((stat) => (
                <details key={`${stat.stat}-${stat.level}`} name="stat-picker">
                  <summary
                    className={styles.summary}
                    aria-label={`${stat.label} for ${card.name}, level ${stat.level} of ${MAX_STAT_LEVEL}. Change`}
                  >
                    {/* The summary's label names the ring; hide it from a second reading. */}
                    <span aria-hidden="true">
                      <StatRing level={stat.level} label={stat.label} />
                    </span>
                  </summary>
                  <div className={styles.picker}>
                    {stat.options.map((option) => (
                      <form key={option.level} action={setStatLevel}>
                        <input
                          type="hidden"
                          name="character"
                          value={card.character}
                        />
                        <input type="hidden" name="stat" value={stat.stat} />
                        <input
                          type="hidden"
                          name="level"
                          value={option.level}
                        />
                        <button
                          type="submit"
                          className={
                            option.current
                              ? `${styles.level} ${styles.current}`
                              : styles.level
                          }
                          aria-pressed={option.current}
                          aria-label={`Set ${stat.label} for ${card.name} to ${option.level}`}
                        >
                          {option.level}
                        </button>
                      </form>
                    ))}
                  </div>
                </details>
              ))}
            </div>
          </section>
        ))}
        <section aria-label="How stats rise">
          <CategoryHeader title="How stats rise" />
          {howTo.rules.rows.map((rule) => (
            <p key={rule.stat} className={styles.rule}>
              <b>{rule.stat}</b>{" "}
              <span className={styles.ruleText}>
                {/* A rule line opens with its stat's name: bold that word once. */}
                {rule.line.startsWith(rule.stat)
                  ? rule.line.slice(rule.stat.length).trimStart()
                  : rule.line}
              </span>
            </p>
          ))}
          <Locked locked={howTo.rules.locked} />
        </section>
        <section aria-label="Where to train">
          <CategoryHeader
            title="Where to train"
            count={howTo.places.rows.length}
          />
          {howTo.places.rows.map((place) => (
            <TrainingPlaceRow
              key={place.id}
              name={place.name}
              tag={place.area?.name}
              detail={[place.stats.join(", "), place.fee]
                .filter(Boolean)
                .join(" · ")}
              chips={
                place.countdownLabel ? (
                  <>
                    <Chip variant="soon-lost">Soon lost</Chip>
                    <Chip variant="countdown">{place.countdownLabel}</Chip>
                  </>
                ) : undefined
              }
            />
          ))}
          <Locked locked={howTo.places.locked} />
        </section>
        <section aria-label="Fitness challenges">
          <CategoryHeader
            title="Fitness challenges"
            done={howTo.challenges.done}
            total={howTo.challenges.total}
          />
          {/* No href: a challenge has no detail page, so no chevron. */}
          {howTo.challenges.rows.map((challenge) => (
            <ChecklistRow
              key={challenge.id}
              id={challenge.id}
              label={`${challenge.title}: ${challenge.requirement}`}
              checked={challenge.checked}
              action={setItemChecked}
            />
          ))}
          <Locked locked={howTo.challenges.locked} />
        </section>
      </main>
      <TabBar active="stats" />
    </div>
  );
}
