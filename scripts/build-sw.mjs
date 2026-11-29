// Bundles the service worker entry (sw/sw.ts) into public/sw.js: one classic
// script, no sourcemap, no minify, no `define`, so the bytes depend only on the
// sources and a deploy that changes no worker code leaves sw.js identical and
// nothing reinstalls on the phone (ADR 0013, "Update"). `pnpm build` runs this
// before `next build`; `pnpm dev` never does.
import { build } from "esbuild";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = new URL("../", import.meta.url);

/** @type {import("esbuild").BuildOptions} */
export const swBuildOptions = {
  entryPoints: [fileURLToPath(new URL("sw/sw.ts", root))],
  bundle: true,
  format: "iife",
  platform: "browser",
  // Lookbehind in lib/offline/handler.ts needs Safari 16.4.
  target: ["es2022", "safari16.4"],
  minify: false,
  sourcemap: false,
  legalComments: "none",
  logLevel: "warning",
};

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const outfile = fileURLToPath(new URL("public/sw.js", root));
  await build({ ...swBuildOptions, outfile });
  console.log(`build-sw: wrote ${outfile}`);
}
