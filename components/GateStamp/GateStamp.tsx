import { PageOpened } from "@/components/PageOpened/PageOpened";
import { gateStamp } from "@/lib/offline/stamp-server";
import { requestProgress } from "@/lib/server/request";

/** Hands the page's gate stamp, from the request's one progress read, to PageOpened. */
export function GateStamp() {
  return <PageOpened stamp={gateStamp(requestProgress())} />;
}
