// Entry point for `pnpm sweep:aliases` (tsx). Offline: reads data/curated only.
// The logic is in alias-sweep-lib.ts so tests can import it.
import { writeFileSync } from "node:fs";
import { loadCurated } from "../lib/curated-load";
import { formatSweep, sweepAliases } from "./alias-sweep-lib";

const args = process.argv.slice(2);
let out: string | undefined;
if (args.length === 2 && args[0] === "--out") {
  out = args[1];
} else if (args.length > 0) {
  console.error("usage: pnpm sweep:aliases [--out <file>]");
  process.exit(1);
}

const report = formatSweep(sweepAliases(loadCurated()));
if (out === undefined) process.stdout.write(report);
else writeFileSync(out, report);
