// Copia de seguridad de la base de datos local (Docker) y prueba de restauración.
//   npm run db:backup          -> crea backups/familyfinance-AAAA-MM-DD-HHMM.dump
//   npm run db:backup -- --verificar
//        además restaura la copia en una base aparte (familyfinance_restore)
//        y comprueba que tenga los mismos registros. NO toca la base real.
import { execFileSync } from "node:child_process";
import { mkdirSync, statSync } from "node:fs";
import path from "node:path";

const CONTAINER = "familyfinance-db";
const USER = "familyfinance";
const DB = "familyfinance";
const RESTORE_DB = "familyfinance_restore";

const docker = (args, opts = {}) => execFileSync("docker", args, { encoding: "utf8", ...opts });
const psql = (db, sql) => docker(["exec", CONTAINER, "psql", "-U", USER, "-d", db, "-tAc", sql]).trim();

const stamp = new Date().toISOString().slice(0, 16).replace("T", "-").replace(":", "");
mkdirSync("backups", { recursive: true });
const file = path.join("backups", `familyfinance-${stamp}.dump`);

// pg_dump en formato comprimido (-Fc), escrito directamente al archivo.
const dump = execFileSync("docker", ["exec", CONTAINER, "pg_dump", "-U", USER, "-d", DB, "-Fc"], {
  maxBuffer: 512 * 1024 * 1024,
});
await import("node:fs").then((fs) => fs.writeFileSync(file, dump));
console.log(`Copia creada: ${file} (${(statSync(file).size / 1024).toFixed(1)} KB)`);

if (process.argv.includes("--verificar")) {
  const tables = ["User", "Family", "FamilyMember", "Transaction", "TransactionAllocation", "AccessPermission", "AuditLog"];
  psql("postgres", `DROP DATABASE IF EXISTS ${RESTORE_DB}`);
  psql("postgres", `CREATE DATABASE ${RESTORE_DB}`);
  execFileSync("docker", ["exec", "-i", CONTAINER, "pg_restore", "-U", USER, "-d", RESTORE_DB, "--no-owner"], { input: dump });

  let ok = true;
  for (const t of tables) {
    const a = psql(DB, `SELECT count(*) FROM "${t}"`);
    const b = psql(RESTORE_DB, `SELECT count(*) FROM "${t}"`);
    const same = a === b;
    ok &&= same;
    console.log(`${same ? "✓" : "✗"} ${t.padEnd(22)} original ${a.padStart(4)} · restaurada ${b.padStart(4)}`);
  }
  psql("postgres", `DROP DATABASE ${RESTORE_DB}`);
  console.log(ok ? "Restauración verificada correctamente." : "¡La restauración NO coincide!");
  process.exit(ok ? 0 : 1);
}
