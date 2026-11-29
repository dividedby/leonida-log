import { join } from "node:path";
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const root = import.meta.dirname;
const eslint = new ESLint({ cwd: root });

const FORM = `export default function X() { return <form action={() => {}} />; }`;

async function messages(file: string, code: string) {
  const [result] = await eslint.lintText(code, {
    filePath: join(root, file),
  });
  return result.messages;
}

describe("raw server-action forms (ADR 0013)", () => {
  it.each([
    "app/stats/page.tsx",
    "app/layout.tsx",
    "components/MarkDone/MarkDone.tsx",
  ])("are an error in %s", async (file) => {
    const found = await messages(file, FORM);
    expect(found.map((m) => m.message)).toContain(
      "Use ActionForm for server-action forms (ADR 0013).",
    );
  });

  it.each([
    "components/ActionForm/ActionForm.tsx",
    "components/ChecklistRow/ChecklistRow.tsx",
    "components/SearchField/SearchField.tsx",
  ])("are allowed in %s", async (file) => {
    const found = await messages(file, FORM);
    expect(found.map((m) => m.message)).not.toContain(
      "Use ActionForm for server-action forms (ADR 0013).",
    );
  });

  it("keeps the getProgress rule on pages", async () => {
    const found = await messages(
      "app/stats/page.tsx",
      `export default function X() { repo.getProgress(); return null; }`,
    );
    expect(found.map((m) => m.message)).toContain(
      "Read progress through requestProgress() (ADR 0013).",
    );
  });
});
