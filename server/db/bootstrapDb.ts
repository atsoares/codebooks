import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import {
  PostgresAnalyticsRepository,
  PostgresBookRepository,
  type AnalyticsRepository,
} from './postgresRepositories';
import type { BookRepository } from '../core/repositories';

export interface ProductionDatabaseBundle {
  bookRepository: BookRepository;
  analyticsRepository: AnalyticsRepository;
  close: () => Promise<void>;
}

/**
 * Initializes PostgreSQL repositories when `DATABASE_URL` is configured (Railway / Neon / Supabase).
 * Returns `null` in local open-source mode so `git clone && npm run dev` needs zero database setup.
 */
export async function bootstrapProductionDatabase(
  databaseUrl = process.env.DATABASE_URL?.trim()
): Promise<ProductionDatabaseBundle | null> {
  if (!databaseUrl) return null;

  const isLocalDb = /localhost|127\.0\.0\.1|\.railway\.internal/i.test(databaseUrl);
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 8_000,
    ssl: isLocalDb ? undefined : { rejectUnauthorized: false },
  });

  // Apply idempotent initial schema migration automatically on startup
  const here = path.dirname(fileURLToPath(import.meta.url));
  const migrationPath = path.join(here, 'migrations', '001_initial_schema.sql');
  const migrationSql = await fs.readFile(migrationPath, 'utf8');
  await pool.query(migrationSql);

  const executor = {
    query: <T = Record<string, unknown>>(text: string, params?: unknown[]) =>
      pool.query(text, params).then((res) => ({ rows: res.rows as T[] })),
  };

  return {
    bookRepository: new PostgresBookRepository(executor),
    analyticsRepository: new PostgresAnalyticsRepository(executor),
    close: () => pool.end(),
  };
}
