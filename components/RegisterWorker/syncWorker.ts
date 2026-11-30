export interface WorkerContainer {
  register(
    url: string,
    options: { scope: string; updateViaCache: "none" },
  ): Promise<unknown>;
  getRegistrations(): Promise<readonly { unregister(): Promise<boolean> }[]>;
}

/**
 * Brings the browser's worker registrations in line with the build: register
 * `/sw.js` in a production build unless the kill flag is set, otherwise
 * unregister every registration (kill mode, and a worker left on localhost by
 * `pnpm start`). Never throws; any failure is one console warning (ADR 0013).
 */
export async function syncWorker(
  container: WorkerContainer | undefined,
  { production, killed }: { production: boolean; killed: boolean },
): Promise<void> {
  if (!container) {
    console.warn("Offline reading is unavailable: no service worker support.");
    return;
  }
  try {
    if (production && !killed) {
      await container.register("/sw.js", {
        scope: "/",
        updateViaCache: "none",
      });
      return;
    }
    const registrations = await container.getRegistrations();
    const results = await Promise.allSettled(
      registrations.map((registration) => registration.unregister()),
    );
    if (results.some((result) => result.status === "rejected")) {
      throw new Error("unregister rejected");
    }
  } catch (error) {
    console.warn("Service worker registration failed.", error);
  }
}
