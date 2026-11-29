import { parse } from "node-html-parser";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OfflinePreview } from "@/lib/offline/store";
import { OfflineBanner } from "./OfflineBanner";

const render = (offline?: boolean) =>
  parse(
    renderToStaticMarkup(
      offline === undefined ? (
        <OfflineBanner />
      ) : (
        <OfflinePreview offline={offline}>
          <OfflineBanner />
        </OfflinePreview>
      ),
    ),
  );

// Always mounted, so a screen reader that ignores a live region inserted with
// its text already in it still announces the change.
describe("OfflineBanner", () => {
  it("is an empty status region while online", () => {
    const status = render().querySelector('[role="status"]');
    expect(status).not.toBeNull();
    expect(status?.innerHTML).toBe("");
  });

  it("holds exactly Offline inside the status region when offline", () => {
    const status = render(true).querySelector('[role="status"]');
    expect(status?.text).toBe("Offline");
    expect(status?.querySelectorAll("*")).toHaveLength(1);
  });
});
