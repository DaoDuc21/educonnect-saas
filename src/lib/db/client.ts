/**
 * EduConnect SaaS - PostgreSQL Database Connection Pool & Query Executor
 * Location: src/lib/db/client.ts
 */

import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';
import { ensureMemoryStoreHydrated } from '@/lib/db/persistence';

const DB_UP_TTL_MS = 30_000;
const DB_BACKOFF_STEPS_MS: readonly number[] = process.env.DATABASE_URL
  ? [5_000, 15_000, 30_000]
  : [60_000, 180_000, 300_000];

const globalForDb = globalThis as unknown as {
  __educonnectPgPool?: Pool;
  __educonnectDbUpUntil?: number;
  __educonnectDbDownUntil?: number;
  __educonnectDbFailureCount?: number;
  __educonnectDbHasChecked?: boolean;
  __educonnectDbProbePromise?: Promise<boolean> | null;
};

function markDbUp(): void {
  globalForDb.__educonnectDbHasChecked = true;
  globalForDb.__educonnectDbFailureCount = 0;
  globalForDb.__educonnectDbDownUntil = 0;
  globalForDb.__educonnectDbUpUntil = Date.now() + DB_UP_TTL_MS;
}

function markDbDown(): void {
  const failures = (globalForDb.__educonnectDbFailureCount || 0) + 1;
  globalForDb.__educonnectDbHasChecked = true;
  globalForDb.__educonnectDbFailureCount = failures;
  globalForDb.__educonnectDbUpUntil = 0;
  const backoffIdx = Math.min(failures - 1, DB_BACKOFF_STEPS_MS.length - 1);
  globalForDb.__educonnectDbDownUntil = Date.now() + DB_BACKOFF_STEPS_MS[backoffIdx];
}

export function getDatabasePool(): Pool {
  if (!globalForDb.__educonnectPgPool) {
    const connectionString =
      process.env.DATABASE_URL ||
      `postgresql://${process.env.POSTGRES_USER || 'educonnect'}:${process.env.POSTGRES_PASSWORD || 'educonnect_dev_pass'}@${process.env.POSTGRES_HOST || '127.0.0.1'}:${process.env.POSTGRES_PORT || '5432'}/${process.env.POSTGRES_DB || 'educonnect_db'}`;

    const needsSsl =
      connectionString.includes('sslmode=require') ||
      connectionString.includes('neon.tech');

    const pool = new Pool({
      connectionString,
      max: Number(process.env.PG_POOL_MAX || 5),
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: Number(process.env.PG_CONNECT_TIMEOUT_MS || 5000),
      ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    });

    pool.on('error', (err) => {
      console.error('[PostgreSQL Pool Error]:', err.message);
      markDbDown();
    });

    globalForDb.__educonnectPgPool = pool;
  }
  return globalForDb.__educonnectPgPool;
}

function runSingleFlightProbe(): Promise<boolean> {
  if (!globalForDb.__educonnectDbProbePromise) {
    globalForDb.__educonnectDbProbePromise = (async () => {
      try {
        const pool = getDatabasePool();
        await pool.query('SELECT 1');
        markDbUp();
        return true;
      } catch {
        markDbDown();
        return false;
      } finally {
        globalForDb.__educonnectDbProbePromise = null;
      }
    })();
  }
  return globalForDb.__educonnectDbProbePromise;
}

export async function isDbReachable(): Promise<boolean> {
  if (process.env.USE_MEMORY_STORE === 'true') {
    await ensureMemoryStoreHydrated();
    return false;
  }

  const now = Date.now();
  if (globalForDb.__educonnectDbUpUntil && now < globalForDb.__educonnectDbUpUntil) {
    return true;
  }
  if (globalForDb.__educonnectDbDownUntil && now < globalForDb.__educonnectDbDownUntil) {
    await ensureMemoryStoreHydrated();
    return false;
  }

  // After the initial probe marks DB down, re-probe non-blockingly in the background
  // so hot API requests never stall waiting on a TCP timeout.
  if (globalForDb.__educonnectDbHasChecked && (globalForDb.__educonnectDbFailureCount || 0) > 0) {
    void runSingleFlightProbe();
    await ensureMemoryStoreHydrated();
    return false;
  }

  const ok = await runSingleFlightProbe();
  if (!ok) {
    await ensureMemoryStoreHydrated();
  }
  return ok;
}

export async function query<T extends QueryResultRow = any>(
  text: string,
  params?: any[]
): Promise<QueryResult<T>> {
  const start = Date.now();
  const clientPool = getDatabasePool();
  try {
    const res = await clientPool.query<T>(text, params);
    markDbUp();
    const duration = Date.now() - start;
    if (process.env.NODE_ENV === 'development' && duration > 50) {
      console.log(`[DB Slow Query] ${duration}ms: ${text.slice(0, 80)}`);
    }
    return res;
  } catch (error: any) {
    if (error?.code === 'ECONNREFUSED' || error?.code === 'ENOTFOUND' || error?.code === 'ETIMEDOUT') {
      markDbDown();
    }
    throw error;
  }
}

export async function transaction<T>(
  callback: (client: PoolClient) => Promise<T>
): Promise<T> {
  const clientPool = getDatabasePool();
  const client = await clientPool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function checkDatabaseHealth(): Promise<{
  connected: boolean;
  latencyMs: number;
  serverTime?: string;
  error?: string;
}> {
  if (process.env.USE_MEMORY_STORE === 'true') {
    await ensureMemoryStoreHydrated();
    return {
      connected: false,
      latencyMs: 0,
      error: 'Configured for Local Disk + Google Drive persistence',
    };
  }

  const start = Date.now();
  try {
    const res = await query('SELECT NOW() as server_time');
    return {
      connected: true,
      latencyMs: Date.now() - start,
      serverTime: res.rows[0]?.server_time,
    };
  } catch (error: any) {
    return {
      connected: false,
      latencyMs: Date.now() - start,
      error: error.message || 'PostgreSQL unavailable (using Server Memory Fallback)',
    };
  }
}
