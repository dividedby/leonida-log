import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OfflinePreview } from "@/lib/offline/store";
import { OfflineNote } from "./OfflineNote";

describe("OfflineNote", () => {
  it("renders nothing while online", () => {
    expect(renderToStaticMarkup(<OfflineNote />)).toBe("");
  });

  it("explains what is paused when offline", () => {
    const markup = renderToStaticMarkup(
      <OfflinePreview offline>
        <OfflineNote />
      </OfflinePreview>,
    );
    expect(markup).toContain(
      "Ticks and Mark mission done come back when you&#x27;re online.",
    );
  });
});
