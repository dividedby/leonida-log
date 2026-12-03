import Link from "next/link";
import { Chip } from "@/components/Chip/Chip";
import { PostcardHeader } from "@/components/PostcardHeader/PostcardHeader";
import { PrimaryButton } from "@/components/PrimaryButton/PrimaryButton";
import { pickerView, type PickerStatus, type PickerView } from "@/lib/picker";
import { getCurated, getRepository } from "@/lib/server/data";
import { saveCompletedPosition, saveStoryPosition } from "./actions";
import styles from "./page.module.css";

// Reads the database per request; build has no DATABASE_PATH.
export const dynamic = "force-dynamic";

type MissionView = Extract<PickerView, { step: "mission" }>;
type MissionRow = MissionView["missions"][number];

/** Whether anything is marked; if so every row keeps a tick-wide slot so titles line up. */
function anyMarked(rows: { status: PickerStatus }[]): boolean {
  return rows.some((r) => r.status !== "ahead");
}

/**
 * A filled pink tick for a completed row, with "Completed" for screen readers.
 * With `reserve`, other rows get an empty slot of the same width.
 */
function DoneTick({
  status,
  reserve,
}: {
  status: PickerStatus;
  reserve: boolean;
}) {
  if (status === "done") {
    return (
      <>
        <span className={styles.tick} aria-hidden="true" />
        <span className={styles.srOnly}>Completed</span>
      </>
    );
  }
  return reserve ? (
    <span className={styles.tickSlot} aria-hidden="true" />
  ) : null;
}

/** The teal chip on the row that holds the saved current mission. */
function HereChip({ status }: { status: PickerStatus }) {
  return status === "current" ? (
    <span className={styles.here}>
      <Chip variant="tip">You&apos;re here</Chip>
    </span>
  ) : null;
}

/** A parallel group's rows sit together under one "Any order" label (ADR 0022). */
function rowBlocks(missions: MissionRow[]): (MissionRow | MissionRow[])[] {
  const blocks: (MissionRow | MissionRow[])[] = [];
  for (const mission of missions) {
    const open = blocks.at(-1);
    if (mission.group === null) blocks.push(mission);
    else if (mission.group.first || !Array.isArray(open)) {
      blocks.push([mission]);
    } else open.push(mission);
  }
  return blocks;
}

function MissionItem({
  view,
  mission,
}: {
  view: MissionView;
  mission: MissionRow;
}) {
  return (
    <li>
      {mission.selected && view.selected ? (
        <form className={styles.selected} action={saveStoryPosition}>
          <input type="hidden" name="mission" value={view.selected.order} />
          <p className={styles.selectedTitle}>
            <DoneTick
              status={view.selected.status}
              reserve={anyMarked(view.missions)}
            />
            <span className={styles.number}>{view.selected.number}</span>
            {view.selected.title}
            <HereChip status={view.selected.status} />
          </p>
          {view.selected.description !== null ? (
            <p className={styles.description}>{view.selected.description}</p>
          ) : null}
          <div className={styles.actions}>
            <PrimaryButton type="submit">
              I&apos;m on this mission
            </PrimaryButton>
            {view.selected.hasNext ? (
              <PrimaryButton type="submit" formAction={saveCompletedPosition}>
                Completed
              </PrimaryButton>
            ) : null}
          </div>
        </form>
      ) : (
        <Link
          className={styles.row}
          href={`/onboarding?chapter=${view.chapter.order}&mission=${mission.order}`}
        >
          <DoneTick
            status={mission.status}
            reserve={anyMarked(view.missions)}
          />
          <span className={styles.number}>{mission.number}</span>
          {mission.title}
          <HereChip status={mission.status} />
        </Link>
      )}
    </li>
  );
}

/** A whole number from a query value, else undefined. */
function numberParam(value: string | string[] | undefined): number | undefined {
  return typeof value === "string" && /^[0-9]+$/.test(value)
    ? Number(value)
    : undefined;
}

/**
 * Story position picker: chapter, then mission. Plain GET links, no client
 * JS. Chapters and missions are addressed by number only (slugs spell
 * titles); the opened chapter lists every mission's number and title, and no
 * other chapter's titles show (ADR 0002). Also serves as the "Change story
 * position" screen once a mission is saved. The selected mission's confirm card
 * shows its description; missions that can be played in either order are
 * grouped under "Any order" (ADR 0022). "Completed" saves the next main mission
 * (the server maps the same posted order); it is absent on the last mission.
 * Against the saved mission, completed chapters and missions show a pink tick
 * and the one holding it a "You're here" chip; nothing is marked on first run.
 */
export default async function Onboarding({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { currentMission } = getRepository().getProgress();
  const view = pickerView(getCurated(), currentMission, {
    chapter: numberParam(params.chapter),
    mission: numberParam(params.mission),
  });

  return (
    <div className={styles.frame}>
      {view.step === "chapter" ? (
        <>
          <PostcardHeader
            title="Where are you?"
            subtitle="Pick your chapter, then your mission."
          />
          <main className={styles.main}>
            <nav aria-label="Chapters">
              <ul className={styles.list}>
                {view.chapters.map((chapter) => (
                  <li key={chapter.order}>
                    <Link
                      className={styles.row}
                      href={`/onboarding?chapter=${chapter.order}`}
                    >
                      <DoneTick
                        status={chapter.status}
                        reserve={anyMarked(view.chapters)}
                      />
                      {chapter.label}
                      <HereChip status={chapter.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            {currentMission !== null ? (
              <Link className={styles.link} href="/">
                Cancel
              </Link>
            ) : null}
          </main>
        </>
      ) : (
        <>
          <PostcardHeader
            eyebrow={view.chapter.label}
            title="Which mission?"
            subtitle="Every mission in this chapter, in order."
          />
          <main className={styles.main}>
            <ul className={styles.list}>
              {rowBlocks(view.missions).map((block) =>
                Array.isArray(block) ? (
                  <li key={block[0].order} className={styles.group}>
                    <p
                      className={styles.groupLabel}
                      id={`any-order-${block[0].order}`}
                    >
                      Any order
                    </p>
                    <p
                      className={styles.groupHint}
                      id={`any-order-hint-${block[0].order}`}
                    >
                      Pick the first one here you haven&apos;t finished.
                    </p>
                    <ul
                      className={styles.list}
                      aria-labelledby={`any-order-${block[0].order}`}
                      aria-describedby={`any-order-hint-${block[0].order}`}
                    >
                      {block.map((mission) => (
                        <MissionItem
                          key={mission.order}
                          view={view}
                          mission={mission}
                        />
                      ))}
                    </ul>
                  </li>
                ) : (
                  <MissionItem key={block.order} view={view} mission={block} />
                ),
              )}
            </ul>
            <Link className={styles.link} href="/onboarding">
              Back to chapters
            </Link>
            {currentMission !== null ? (
              <Link className={styles.link} href="/">
                Cancel
              </Link>
            ) : null}
          </main>
        </>
      )}
    </div>
  );
}
