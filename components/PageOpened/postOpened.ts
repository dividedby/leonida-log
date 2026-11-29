import type { OpenedMessage } from "@/lib/offline/sw-types";

export interface OpenedTarget {
  postMessage(message: unknown): void;
}

/**
 * Tell the service worker a page was opened. Does nothing, and says so,
 * when no worker controls the page (always, until one is registered).
 */
export function postOpened(
  controller: OpenedTarget | null | undefined,
  url: string,
  stamp: string,
): boolean {
  if (!controller) return false;
  const message: OpenedMessage = { type: "opened", url, stamp };
  controller.postMessage(message);
  return true;
}
