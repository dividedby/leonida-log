import { describe, expect, it, vi } from "vitest";
import { postOpened } from "./postOpened";

describe("postOpened", () => {
  it.each([
    ["no controller (null)", null],
    ["no controller (undefined)", undefined],
  ])("posts nothing with %s", (_name, controller) => {
    expect(postOpened(controller, "/map", "dev.abc")).toBe(false);
  });

  it("posts the opened message to an active worker", () => {
    const controller = { postMessage: vi.fn() };
    expect(postOpened(controller, "/map?x=1", "dev.abc")).toBe(true);
    expect(controller.postMessage).toHaveBeenCalledExactlyOnceWith({
      type: "opened",
      url: "/map?x=1",
      stamp: "dev.abc",
    });
  });
});
