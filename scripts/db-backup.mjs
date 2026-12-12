// Copia de seguridad de la base de datos y prueba de restauración (usa Docker).
//
//   npm run db:backup                -> copia de la base LOCAL (contenedor Docker)
//   npm run db:backup -- --verificar -> además restaura la copia en una base
//                                       aparte (familyfinance_restore) y compara
//                                       los registros. NO toca la base original.
//
// Para copiar la base ONLINE (Neon), pon su dirección directa (la que NO tiene
// "-pooler") en la variable BACKUP_DATABASE_URL solo para ese comando:
//
//   $env:BACKUP_DATABASE_URL = Read-Host "Pega la DIRECT_URL"
//   npm run db:backup -- --verificar
//   Remove-Item Env:BACKUP_DATABASE_URL
//
// La dirección nunca se imprime ni se guarda; se pasa a Docker como variable de
// entorno. La copia queda en backups/ (ignorada por git).
import { execFileSync } from "node:child_process";
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const CONTAINER = "familyfinance-db";
const USER = "familyfinance";
const DB = "familyfinance";
const RESTORE_DB = "familyfinance_restore";
const LOCAL_MAJOR = 17; // versión de PostgreSQL del contenedor local
const TABLES = ["User", "Family", "FamilyMember", "Category", "PaymentMethod", "Transaction", "TransactionAllocation", "AccessPermission", "AuditLog"];

const remoteUrl = process.env.BACKUP_DATABASE_URL?.trim();
const BIG = { maxBuffer: 512 * 1024 * 1024 };

const docker = (args, opts = {}) => execFileSync("docker", args, { encoding: "utf8", ...opts });
const localSql = (db, sql) => docker(["exec", CONTAINER, "psql", "-U", USER, "-d", db, "-tAc", sql]).trim();

// Herramientas de PostgreSQL en un contenedor temporal, con la dirección en una
// variable de entorno (no en la línea de comandos).
const remote = (image, script, opts = {}) =>
  execFileSync("docker", ["run", "--rm", "-e", "PGURL", image, "sh", "-c", script], {
    ...opts,
    env: { ...process.env, PGURL: remoteUrl },
  });
const remoteSql = (image, sql) =>
  remote(image, `psql "$PGURL" -tAc '${sql.replaceAll("'", "'\\''")}'`, { encoding: "utf8" }).trim();

const source = remoteUrl ? "online" : "local";
const stamp = new Date().toISOString().slice(0, 16).replace("T", "-").replace(":", "");
mkdirSync("backups", { recursive: true });
const file = path.join("backups", `familyfinance-${source}-${stamp}.dump`);

let dump;
let countSource;
try {
  if (remoteUrl) {
    // pg_dump debe ser de la misma versión que el servidor (o más nueva).
    const major = Number(remoteSql(`postgres:${LOCAL_MAJOR}`, "SHOW server_version_num")) / 10000 | 0;
    const image = `postgres:${Math.max(major, LOCAL_MAJOR)}`;
    console.log(`Base online: PostgreSQL ${major}.`);
    dump = remote(image, `pg_dump "$PGURL" -Fc --no-owner --no-privileges`, BIG);
    countSource = (t) => remoteSql(image, `SELECT count(*) FROM "${t}"`);
    if (major > LOCAL_MAJOR && process.argv.includes("--verificar")) {
      console.log(`Aviso: la base local es PostgreSQL ${LOCAL_MAJOR}; no se puede verificar una copia de la ${major}.`);
      process.argv = process.argv.filter((a) => a !== "--verificar");
    }
  } else {
    dump = execFileSync("docker", ["exec", CONTAINER, "pg_dump", "-U", USER, "-d", DB, "-Fc"], BIG);
    countSource = (t) => localSql(DB, `SELECT count(*) FROM "${t}"`);
  }
} catch (e) {
  // No mostramos el error completo: podría incluir la dirección de la base.
  const msg = String(e.stderr ?? e.message).replace(/postgres(ql)?:\/\/\S+/g, "<dirección oculta>");
  console.error("No se pudo crear la copia:\n" + msg.split("\n").slice(0, 3).join("\n"));
  process.exit(1);
}

writeFileSync(file, dump);
console.log(`Copia creada: ${file} (${(statSync(file).size / 1024).toFixed(1)} KB)`);

if (process.argv.includes("--verificar")) {
  localSql("postgres", `DROP DATABASE IF EXISTS ${RESTORE_DB}`);
  localSql("postgres", `CREATE DATABASE ${RESTORE_DB}`);
  execFileSync("docker", ["exec", "-i", CONTAINER, "pg_restore", "-U", USER, "-d", RESTORE_DB, "--no-owner", "--no-privileges"], {
    input: dump,
  });

  let ok = true;
  for (const t of TABLES) {
    const a = countSource(t);
    const b = localSql(RESTORE_DB, `SELECT count(*) FROM "${t}"`);
    const same = a === b;
    ok &&= same;
    console.log(`${same ? "✓" : "✗"} ${t.padEnd(22)} original ${a.padStart(4)} · restaurada ${b.padStart(4)}`);
  }
  localSql("postgres", `DROP DATABASE ${RESTORE_DB}`);
  console.log(ok ? "Restauración verificada correctamente." : "¡La restauración NO coincide!");
  process.exit(ok ? 0 : 1);
}
