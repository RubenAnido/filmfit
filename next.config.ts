import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Ficheros que acompañan al despliegue: los datos ficticios sí; los reales, nunca.
  outputFileTracingIncludes: { "/*": ["./data/demo/**/*"] },
  outputFileTracingExcludes: { "/*": ["./data/real/**/*"], "next-server": ["./data/real/**/*"] },
  cacheComponents: true,
  partialPrefetching: true,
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
