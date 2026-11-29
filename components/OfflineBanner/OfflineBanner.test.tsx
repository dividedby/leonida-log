import { parse } from "node-html-parser";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OfflinePreview } from "@/lib/offline/store";
import { OfflineBanner } from "./OfflineBanner";

describe("OfflineBanner", () => {
  it("renders nothing while online", () => {
    expect(renderToStaticMarkup(<OfflineBanner />)).toBe("");
  });

  it("is a status region reading exactly Offline when offline", () => {
    const root = parse(
      renderToStaticMarkup(
        <OfflinePreview offline>
          <OfflineBanner />
        </OfflinePreview>,
      ),
    );
    const banner = root.querySelector('[role="status"]');
    expect(banner?.text).toBe("Offline");
    expect(banner?.children).toHaveLength(0);
  });
});
