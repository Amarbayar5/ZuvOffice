import "./load-env";
import fs from "node:fs";
import path from "node:path";

async function main() {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (databaseUrl) {
    if (process.env.ALLOW_DB_RESET !== "true") {
      console.error("Refusing to reset a DATABASE_URL database. Set ALLOW_DB_RESET=true to confirm.");
      process.exit(1);
    }
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: databaseUrl });
    await pool.query("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;");
    await pool.end();
    console.log("PostgreSQL schema public reset.");
    return;
  }
  const dataDir = process.env.PGLITE_DATA_DIR || path.join(process.cwd(), ".data", "pglite");
  fs.rmSync(dataDir, { recursive: true, force: true });
  console.log("Local PGlite data removed:", dataDir);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
