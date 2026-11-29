import { isRedirectError } from "next/dist/client/components/redirect-error";
import { getSnapshot, setOffline } from "./store";

export type GuardDeps = {
  isOffline: () => boolean;
  markOffline: () => void;
  fetch: typeof fetch;
  reload: () => void;
};

const browser = (): GuardDeps => ({
  isOffline: getSnapshot,
  markOffline: () => setOffline(true),
  fetch: (...args) => fetch(...args),
  reload: () => window.location.reload(),
});

/**
 * Runs a write so a dropped signal loses nothing (ADR 0013). Offline: the
 * action is not called. A network failure (`TypeError`) is probed against
 * /api/health: the probe failing too marks the store offline and swallows the
 * error, so `useOptimistic` settles back to the saved state; an opaque
 * redirect means the Access session expired and the page reloads to the
 * login; an answer means the network is fine and the error is real. Next's
 * redirect error and anything else is rethrown.
 */
export async function guardAction(
  action: () => void | Promise<void>,
  deps: GuardDeps = browser(),
): Promise<void> {
  if (deps.isOffline()) return;
  try {
    await action();
  } catch (error) {
    if (isRedirectError(error) || !(error instanceof TypeError)) throw error;
    let response: Response;
    try {
      response = await deps.fetch("/api/health", {
        redirect: "manual",
        cache: "no-store",
      });
    } catch {
      deps.markOffline();
      return;
    }
    if (response.type === "opaqueredirect") {
      deps.reload();
      return;
    }
    throw error;
  }
}
