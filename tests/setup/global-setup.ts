import { execSync } from "node:child_process";
import { Client } from "pg";

/** Crea la base de datos de pruebas si no existe y le aplica las migraciones. */
export default async function setup() {
  const testUrl = new URL(process.env.TEST_DATABASE_URL!);
  const dbName = testUrl.pathname.slice(1);
  if (!/^[a-z0-9_]+$/i.test(dbName) || !dbName.endsWith("_test")) {
    throw new Error(`Por seguridad, la base de pruebas debe terminar en _test (recibido: ${dbName}).`);
  }

  const adminUrl = new URL(testUrl);
  adminUrl.pathname = "/postgres";
  const client = new Client({ connectionString: adminUrl.toString() });
  await client.connect();
  const { rowCount } = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
  if (!rowCount) await client.query(`CREATE DATABASE "${dbName}"`);
  await client.end();

  execSync("npx prisma migrate deploy", {
    stdio: "pipe",
    env: { ...process.env, DATABASE_URL: testUrl.toString() },
  });
}
