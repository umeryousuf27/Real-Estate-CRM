import type { NextConfig } from "next";

// shortcut: Cache Components (cacheComponents/partialPrefetching) is off for the MVP so pages can read
// the session cookie without Suspense boundaries everywhere; turn it on when pages are tuned for streaming.
// The dev badge sits bottom-left, on top of the phone bottom bar.
const nextConfig: NextConfig = {
  devIndicators: false,
  // The Postgres driver is a Node library; keep it external so the server bundle loads it at runtime.
  serverExternalPackages: ["postgres"],
  // The service worker must never be cached by the browser, or users get stuck on an old one.
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
