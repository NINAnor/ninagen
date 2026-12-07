import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  basePath: process.env.PAGES_BASE_PATH?.replace(/\/+$/, "") || undefined,
  env: {
    NEXT_PUBLIC_BASE_PATH: process.env.PAGES_BASE_PATH?.replace(/\/+$/, "") ?? "",
  },
  reactCompiler: true,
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
