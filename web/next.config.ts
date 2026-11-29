import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Hide the Next.js dev tools badge so demos and screenshots show only the app.
  devIndicators: false,
  partialPrefetching: true,
  // CV uploads on the mock portal (max 5 MB + multipart overhead)
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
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
