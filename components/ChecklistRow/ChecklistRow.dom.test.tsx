// @vitest-environment jsdom
import { act, Component, useState, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChecklistRow } from "./ChecklistRow";

// React's act() needs to be told it is in a test environment.
(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
});

/**
 * A row whose action stores the posted state and then re-renders it, as a
 * server action's revalidation does: the new `checked` prop arrives in the
 * same transition that ends the action.
 */
function Stored({ initial, posted }: { initial: boolean; posted: string[] }) {
  const [stored, setStored] = useState(initial);
  async function action(formData: FormData) {
    const checked = formData.get("checked") === "true";
    posted.push(String(formData.get("checked")));
    await Promise.resolve();
    setStored(checked);
  }
  return <ChecklistRow id="a" label="Find" checked={stored} action={action} />;
}

async function mount(initial: boolean, posted: string[]) {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root!.render(<Stored initial={initial} posted={posted} />),
  );
  const box = container.querySelector<HTMLInputElement>(
    'input[type="checkbox"]',
  )!;
  const field = container.querySelector<HTMLInputElement>(
    'input[name="checked"]',
  )!;
  return { box, field };
}

describe("ChecklistRow toggle", () => {
  // The form action's reset, at the end of the action, must not undo the box.
  it.each([
    { from: false, to: true },
    { from: true, to: false },
  ])(
    "stays $to once the action resolves and the page re-renders checked=$to",
    async ({ from, to }) => {
      const posted: string[] = [];
      const { box, field } = await mount(from, posted);
      box.focus();

      await act(async () => box.click());

      expect(posted).toEqual([String(to)]);
      expect(box.checked).toBe(to);
      // The next click posts the opposite of what is now stored.
      expect(field.value).toBe(String(from));
      // Keyboard focus stays on the same checkbox.
      expect(document.activeElement).toBe(box);
    },
  );

  it("posts the new state on each of two ticks", async () => {
    const posted: string[] = [];
    const { box } = await mount(false, posted);
    await act(async () => box.click());
    await act(async () => box.click());
    expect(posted).toEqual(["true", "false"]);
    expect(box.checked).toBe(false);
  });

  // A server action that throws ("Invalid request") must reach the nearest
  // error boundary (app/error.tsx), as it did through the form action.
  it("sends a rejected action to the error boundary", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    class Boundary extends Component<
      { children: ReactNode },
      { error: Error | null }
    > {
      state = { error: null as Error | null };
      static getDerivedStateFromError(error: Error) {
        return { error };
      }
      render() {
        return this.state.error ? (
          <p data-fallback>{this.state.error.message}</p>
        ) : (
          this.props.children
        );
      }
    }
    const action = async () => {
      throw new Error("Invalid request");
    };
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    await act(async () =>
      root!.render(
        <Boundary>
          <ChecklistRow id="a" label="Find" checked={false} action={action} />
        </Boundary>,
      ),
    );

    await act(async () =>
      container!
        .querySelector<HTMLInputElement>('input[type="checkbox"]')!
        .click(),
    );

    expect(container.querySelector("[data-fallback]")?.textContent).toBe(
      "Invalid request",
    );
    consoleError.mockRestore();
  });
});
