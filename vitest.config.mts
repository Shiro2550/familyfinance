import "dotenv/config";
import path from "node:path";
import { defineConfig } from "vitest/config";

// Las pruebas de integración usan una base de datos aparte (…_test) para no
// tocar los datos de desarrollo. Se crea y migra sola en global-setup.ts.
function testDatabaseUrl() {
  const fromEnv = process.env.TEST_DATABASE_URL;
  if (fromEnv) return fromEnv;
  const url = new URL(process.env.DATABASE_URL ?? "postgresql://familyfinance:familyfinance@localhost:5433/familyfinance");
  url.pathname = `${url.pathname.replace(/\/$/, "")}_test`;
  return url.toString();
}

const TEST_DATABASE_URL = testDatabaseUrl();
process.env.TEST_DATABASE_URL = TEST_DATABASE_URL;

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      // "server-only" solo tiene sentido dentro de Next; en pruebas no hace nada.
      "server-only": path.resolve(import.meta.dirname, "tests/setup/empty.ts"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/setup/global-setup.ts"],
    env: { DATABASE_URL: TEST_DATABASE_URL, SESSION_SECRET: "test-secret-solo-para-pruebas-0123456789" },
    // Las pruebas de integración comparten la misma base: una a la vez.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
});
