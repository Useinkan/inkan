import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // the floating dev badge sits on top of the design; build errors still show in the overlay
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
