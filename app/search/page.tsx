import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { CategoryHeader } from "@/components/CategoryHeader/CategoryHeader";
import { NavRow } from "@/components/NavRow/NavRow";
import { PostcardHeader } from "@/components/PostcardHeader/PostcardHeader";
import { SearchField } from "@/components/SearchField/SearchField";
import { TabBar } from "@/components/TabBar/TabBar";
import { TrainingPlaceRow } from "@/components/TrainingPlaceRow/TrainingPlaceRow";
import { missKey, normalizeQuery, searchView } from "@/lib/search";
import { getCurated, getRepository } from "@/lib/server/data";
import { PlaceRow } from "../PlaceRows";
import { SectionRows } from "../SectionRows";
import { SpotSetSection } from "../SpotRows";
import styles from "./page.module.css";

// Reads the database per request; build has no DATABASE_PATH.
export const dynamic = "force-dynamic";

/** The first `q` as typed, else "". */
function queryParam(value: string | string[] | undefined): string {
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === "string" ? first : "";
}

function matchLabel(count: number): string {
  if (count === 0) return "No matches";
  return count === 1 ? "1 match" : `${count} matches`;
}

/** A router prefetch, which isn't a search: skipped by the zero-result log. */
function isPrefetch(h: Headers): boolean {
  return (
    h.has("next-router-prefetch") ||
    h.get("purpose")?.toLowerCase() === "prefetch"
  );
}

/**
 * Search results (ADR 0015, ADR 0020). The query is matched on the server
 * against the visible sets only (items, opened optional missions, visible POIs,
 * visible collectible spots, reached areas and reached main missions, with
 * their aliases), so a hidden title gets the same page as a nonsense query.
 * The query is echoed as text and never reaches the page title.
 * A query with no matches is counted after the response (ADR 0020): a hidden
 * title and nonsense both count, nothing reads the count back, and a failed
 * write changes nothing on the page.
 */
export default async function Search({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const repo = getRepository();
  const { currentMission, spoilerMode } = repo.getProgress();
  if (currentMission === null) redirect("/onboarding");

  const view = searchView(
    getCurated(),
    currentMission,
    repo.checkedItemIds(),
    queryParam(params.q),
    repo.poiVisits(),
    spoilerMode,
  );
  const searched = normalizeQuery(view.query).length > 0;
  const key = view.count === 0 ? missKey(view.query) : null;
  if (key !== null && !isPrefetch(await headers())) {
    const today = new Date().toISOString().slice(0, 10);
    after(() => {
      try {
        repo.recordSearchMiss(key, today);
      } catch (error) {
        console.error("search miss not recorded", error);
      }
    });
  }
  const subtitle = searched ? matchLabel(view.count) : undefined;

  return (
    <div className={styles.frame}>
      <PostcardHeader eyebrow="Map" title="Search" subtitle={subtitle} />
      <main className={styles.main}>
        <Link className={styles.back} href="/map">
          Back to map
        </Link>
        <SearchField q={view.query} />
        {searched && view.count === 0 ? (
          <>
            <p className={styles.none}>
              Nothing you&apos;ve reached matches “{view.query}”.
            </p>
            <p className={styles.note}>
              Search looks through the checklist, the optional missions
              you&apos;ve opened, the story missions, places, collectible spots
              and areas you&apos;ve reached.
            </p>
          </>
        ) : null}
        {view.areas.length > 0 ? (
          <section aria-label="Areas">
            <CategoryHeader title="Areas" count={view.areas.length} />
            {view.areas.map((area) => (
              <NavRow
                key={area.slug}
                href={area.href}
                name={area.name}
                badge={area.badge}
              />
            ))}
          </section>
        ) : null}
        {view.pois.length > 0 ? (
          <section aria-label="Places">
            <CategoryHeader title="Places" count={view.pois.length} />
            {view.pois.map((row) => (
              <PlaceRow key={row.id} row={row} sheet />
            ))}
          </section>
        ) : null}
        {view.spots.map((group) => (
          <SpotSetSection key={group.id} group={group} />
        ))}
        {view.missions.length > 0 ? (
          <section aria-label="Story missions">
            <CategoryHeader
              title="Story missions"
              count={view.missions.length}
            />
            {view.missions.map((mission) => (
              <TrainingPlaceRow
                key={mission.order}
                name={mission.title}
                detail={mission.description ?? undefined}
              />
            ))}
          </section>
        ) : null}
        {view.groups.map((group) => (
          <SectionRows
            key={group.category}
            section={{
              key: group.category,
              title: group.label,
              done: group.done,
              total: group.total,
              rows: group.rows,
            }}
          />
        ))}
      </main>
      <TabBar active="map" />
    </div>
  );
}
