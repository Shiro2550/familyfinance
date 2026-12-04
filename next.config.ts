import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Todas las páginas de la app dependen de la sesión del usuario,
  // así que usamos renderizado dinámico clásico (sin Cache Components).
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
