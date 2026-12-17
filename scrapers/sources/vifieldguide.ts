import { extractorFor } from "../extract";
import { readSitemap } from "../sitemap";
import type { SourceModule } from "../types";

const SITEMAP = "https://vifieldguide.com/sitemap.xml";

// Inside <main>: the "Last updated" stamp, the report link, the completion
// checkbox and the run-progress counter change per visitor or per edit
// without the guide text changing.
const CHROME = ["p.stamp", "p.report-link", "label.complete", "div.progress"];

export const vifieldguide: SourceModule = {
  id: "vifieldguide",
  name: "VI Field Guide",
  enabled: true,
  hosts: ["vifieldguide.com"],
  method: "sitemap",
  // The whole site is GTA 6, so every sitemap URL is a guide page. The Atom
  // feed carries summaries only and is not used.
  // Covers the whole site. The weekly caps together set the scrape unit's
  // TimeoutStartSec (deploy/leonida-log-scrape.service; sources.test.ts).
  maxPagesPerRun: 300,
  reportNote:
    "Tier A until proven otherwise: can carry a value alone; record 'VI Field Guide only' in the evidence note.",
  async discover(ctx) {
    const sitemap = await readSitemap(ctx.fetch, SITEMAP);
    return sitemap.entries.map((e) => ({
      url: e.loc,
      remoteModified: e.lastmod,
    }));
  },
  extract: extractorFor(["main"], CHROME),
};
