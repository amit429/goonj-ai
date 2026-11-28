import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The E2E server builds into its own folder so it can run next to `pnpm dev`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Self-contained server bundle for the Docker image (`node server.js`).
  output: "standalone",
  // Prisma's pg driver adapter and pg itself must stay as runtime requires.
  serverExternalPackages: ["@prisma/adapter-pg", "pg"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  poweredByHeader: false,
  // The floating dev badge covers bottom-anchored buttons on phone layouts.
  devIndicators: false,
};

export default nextConfig;
