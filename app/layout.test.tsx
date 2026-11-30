import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ theme: "system" }));

vi.mock("server-only", () => ({}));
vi.mock("next/font/google", () => ({
  Anton: () => ({ variable: "anton" }),
  Work_Sans: () => ({ variable: "work-sans" }),
}));
vi.mock("@/lib/server/data", () => ({
  getRepository: () => ({ getProgress: () => ({ theme: state.theme }) }),
}));

const { default: RootLayout } = await import("./layout");

describe("root layout", () => {
  it.each(["dark", "light"])("sets the %s theme from progress", (theme) => {
    state.theme = theme;
    expect(renderToStaticMarkup(RootLayout({ children: null }))).toContain(
      `data-theme="${theme}"`,
    );
  });
});
