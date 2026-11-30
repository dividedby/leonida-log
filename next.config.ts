import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Native module: load from node_modules at runtime, don't bundle.
  serverExternalPackages: ["better-sqlite3"],
  async headers() {
    return [
      {
        // The cleanup stub (ADR 0017): neither the browser nor Cloudflare's edge
        // may keep an old copy. No Service-Worker-Allowed: scope stays "/".
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
