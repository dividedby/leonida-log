import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    // Agent worktrees live under .claude/worktrees/; exclude them so a
    // main-checkout run doesn't glob their test copies.
    exclude: [...configDefaults.exclude, ".claude/**"],
    // Local default for the owner's 8 GB Mac: an uncapped run starts one
    // worker per core and has failed under memory pressure. CI passes its
    // own `--maxWorkers`, which overrides this.
    maxWorkers: 2,
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
    },
  },
});
