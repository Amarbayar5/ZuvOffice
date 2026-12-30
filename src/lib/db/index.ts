import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { migrate as migratePg } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import * as schema from "./schema";
import type { Database } from "./types";

type DbGlobal = {
  promise?: Promise<Database>;
  close?: () => Promise<void>;
};

const globalForDb = globalThis as unknown as { __zuvDb?: DbGlobal };
const state: DbGlobal = (globalForDb.__zuvDb ??= {});

/**
 * Returns a singleton database handle.
 *
 * - If DATABASE_URL is set → PostgreSQL via node-postgres (production).
 * - Otherwise → embedded PostgreSQL (PGlite). Local dev persists under .data/pglite.
 *   On Vercel without DATABASE_URL we fall back to in-memory PGlite so that
 *   preview/demo deployments still boot (data is ephemeral — configure a
 *   managed PostgreSQL database for real production use).
 */
export function getDb(): Promise<Database> {
  if (!state.promise) {
    state.promise = initDb().catch((err) => {
      state.promise = undefined;
      throw err;
    });
  }
  return state.promise;
}

async function initDb(): Promise<Database> {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  const migrationsFolder = path.join(process.cwd(), "drizzle");
  let db: Database;

  if (databaseUrl) {
    const needsSsl =
      /sslmode=(require|verify-ca|verify-full)/i.test(databaseUrl) ||
      /neon\.tech|supabase\.co|render\.com|vercel-storage\.com/i.test(databaseUrl);
    const pool = new Pool({
      connectionString: databaseUrl,
      max: Number(process.env.DB_POOL_MAX ?? 10),
      ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    });
    db = drizzlePg(pool, { schema }) as unknown as Database;
    state.close = async () => {
      await pool.end();
    };
    if (process.env.DB_AUTO_MIGRATE !== "false") {
      await migratePg(db as never, { migrationsFolder });
    }
  } else {
    const memoryOnly = process.env.VERCEL === "1" || process.env.VERCEL === "true";
    let client: PGlite;
    if (memoryOnly) {
      client = new PGlite();
    } else {
      const dataDir = process.env.PGLITE_DATA_DIR || path.join(process.cwd(), ".data", "pglite");
      fs.mkdirSync(path.dirname(dataDir), { recursive: true });
      client = new PGlite(dataDir);
    }
    db = drizzlePglite(client, { schema }) as unknown as Database;
    state.close = async () => {
      await client.close();
    };
    if (process.env.DB_AUTO_MIGRATE !== "false") {
      await migratePglite(db as never, { migrationsFolder });
    }
  }

  // Auto-seed demo data on a brand-new database when demo mode is enabled.
  if (process.env.SEED_DEMO_MODE === "true") {
    const existing = await db.select({ id: schema.roles.id }).from(schema.roles).limit(1);
    if (existing.length === 0) {
      const { seedDatabase } = await import("./seed");
      await seedDatabase(db);
    }
  }

  return db;
}

export async function closeDb(): Promise<void> {
  if (state.close) await state.close();
  state.promise = undefined;
  state.close = undefined;
}
