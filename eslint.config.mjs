import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const getProgressRule = {
  selector: "CallExpression[callee.property.name='getProgress']",
  message: "Read progress through requestProgress() (ADR 0013).",
};

const rawFormRule = {
  selector: "JSXOpeningElement[name.name='form']",
  message: "Use ActionForm for server-action forms (ADR 0013).",
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "coverage/**",
    ".claude/worktrees/**",
    "public/sw.js", // static cleanup stub (ADR 0017)
  ]),
  // One progress read per request, and no raw server-action form on a page (ADR 0013);
  // server actions keep the repository. Both selectors sit in one rule so neither overrides the other.
  {
    files: ["app/**/page.tsx", "app/layout.tsx"],
    rules: {
      "no-restricted-syntax": ["error", getProgressRule, rawFormRule],
    },
  },
  // Every server-action form goes through ActionForm so it is disabled offline
  // (ADR 0013). ChecklistRow guards its own; SearchField is a GET form with no write.
  {
    files: ["app/**/*.tsx", "components/**/*.tsx"],
    ignores: [
      "app/**/page.tsx",
      "app/layout.tsx",
      "components/ActionForm/ActionForm.tsx",
      "components/ChecklistRow/ChecklistRow.tsx",
      "components/SearchField/SearchField.tsx",
    ],
    rules: { "no-restricted-syntax": ["error", rawFormRule] },
  },
  // Must stay last: turns off stylistic rules that conflict with Prettier.
  prettier,
]);

export default eslintConfig;
