import "dotenv/config";
import { defineConfig } from "prisma/config";

// En Neon hay dos direcciones: la "pooled" (DATABASE_URL, la usa la app) y la
// directa (DIRECT_URL). Las migraciones necesitan la directa; en local, si no
// hay DIRECT_URL, se usa DATABASE_URL.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env["DIRECT_URL"] || process.env["DATABASE_URL_UNPOOLED"] || process.env["DATABASE_URL"],
  },
});
