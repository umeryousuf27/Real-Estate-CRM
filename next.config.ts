import type { NextConfig } from "next";

// shortcut: Cache Components (cacheComponents/partialPrefetching) is off for the MVP so pages can read
// the session cookie without Suspense boundaries everywhere; turn it on when pages are tuned for streaming.
// The dev badge sits bottom-left, on top of the phone bottom bar.
const nextConfig: NextConfig = {
  devIndicators: false,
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
