import "server-only";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";
import { migrationSql } from "./migrate";

/**
 * Database connection.
 * - DATABASE_URL set (Vercel + Neon Postgres): uses Neon's serverless HTTP driver.
 * - Not set (local development): uses PGlite, a real Postgres stored in ./.data/pglite.
 * The schema is created/updated automatically on first use.
 */
export type DB = PgDatabase<PgQueryResultHKT, typeof schema>;

type Holder = { db?: Promise<DB> };
const g = globalThis as unknown as { __sfcDb?: Holder };
const holder: Holder = (g.__sfcDb ??= {});

/** Connection string from Vercel (Neon / Vercel Postgres set one of these). */
export const databaseUrl = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.NEON_DATABASE_URL || "";

/**
 * On Vercel the file system is read-only, so the local PGlite database can't be used.
 * Pages check this first and show setup steps instead of crashing.
 */
export const dbConfigured = () => Boolean(databaseUrl()) || !process.env.VERCEL;

async function connect(): Promise<DB> {
  const url = databaseUrl();
  if (url) {
    const { neon } = await import("@neondatabase/serverless");
    const { drizzle } = await import("drizzle-orm/neon-http");
    const client = neon(url);
    for (const stmt of migrationSql) await client.query(stmt);
    return drizzle({ client, schema }) as unknown as DB;
  }
  if (process.env.VERCEL) throw new Error("No database connected. Add a Neon Postgres database in Vercel → Storage.");
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const dir = process.env.PGLITE_DIR ?? "./.data/pglite";
  const { mkdir } = await import("node:fs/promises");
  await mkdir(dir, { recursive: true });
  const client = new PGlite(dir);
  for (const stmt of migrationSql) await client.exec(stmt);
  return drizzle({ client, schema }) as unknown as DB;
}

/** Shared connection (one per server process). */
export function getDb(): Promise<DB> {
  holder.db ??= connect().catch((e) => {
    holder.db = undefined;
    throw e;
  });
  return holder.db;
}

export { schema };
