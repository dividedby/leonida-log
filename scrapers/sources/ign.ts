import { extractorFor } from "../extract";
import { readSitemap } from "../sitemap";
import type { SourceModule } from "../types";

// Ziff Davis's terms of use ban automated retrieval. The owner chose breadth
// over a per-site terms allowlist (ADR 0007). Remove this module (and purge
// its candidates) if IGN objects.
const SITEMAP = "https://www.ign.com/rss/sitemap-wikis-gta-6.xml";

export const ign: SourceModule = {
  id: "ign",
  name: "IGN",
  enabled: true,
  hosts: ["www.ign.com"],
  method: "sitemap",
  // 40 a week fell behind a wiki that grew by about 550 pages in a week; 300
  // (as VI Field Guide) at the 5 s host gap is about 25 minutes a run.
  maxPagesPerRun: 300,
  async discover(ctx) {
    const sitemap = await readSitemap(ctx.fetch, SITEMAP);
    return sitemap.entries.map((e) => ({
      url: e.loc,
      remoteModified: e.lastmod,
    }));
  },
  extract: extractorFor(['[data-cy="wiki-page"]', ".wiki-page", "main"]),
};
