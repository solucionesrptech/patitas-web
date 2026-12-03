import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // En desarrollo Next registra en la terminal los argumentos de cada Server Function:
  // incluirían nombres de dueños y mascotas. Prohibido por CLAUDE.md (sin datos personales en logs).
  logging: { serverFunctions: false },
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
