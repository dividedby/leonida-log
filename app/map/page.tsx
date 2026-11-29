import { redirect } from "next/navigation";
import { GateStamp } from "@/components/GateStamp/GateStamp";
import { PostcardHeader } from "@/components/PostcardHeader/PostcardHeader";
import { Schematic } from "@/components/Schematic/Schematic";
import { SearchField } from "@/components/SearchField/SearchField";
import { TabBar } from "@/components/TabBar/TabBar";
import { mapView } from "@/lib/map";
import { getCurated, getRepository } from "@/lib/server/data";
import { requestProgress } from "@/lib/server/request";
import { SectionRows } from "../SectionRows";
import styles from "./page.module.css";

// Reads the database per request; build has no DATABASE_PATH.
export const dynamic = "force-dynamic";

export default function MapScreen() {
  const repo = getRepository();
  const { currentMission } = requestProgress();
  if (currentMission === null) redirect("/onboarding");

  const view = mapView(getCurated(), currentMission, repo.checkedItemIds());

  return (
    <div className={styles.frame}>
      <GateStamp />
      <PostcardHeader
        eyebrow={view.header.eyebrow}
        title={view.header.title}
        subtitle="Tap an area, or search"
      />
      <main className={styles.main}>
        <SearchField />
        <Schematic counties={view.counties} regions={view.regions} />
        {view.anywhere ? <SectionRows section={view.anywhere} /> : null}
      </main>
      <TabBar active="map" />
    </div>
  );
}
