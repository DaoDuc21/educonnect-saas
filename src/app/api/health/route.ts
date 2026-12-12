import { NextResponse } from 'next/server';
import { checkDatabaseHealth } from '@/lib/db/client';
import { ensureMemoryStoreHydrated, getPersistenceStatus } from '@/lib/db/persistence';
import { cache } from '@/lib/db/redis';

export const dynamic = 'force-dynamic';

export async function GET() {
  const dbHealth = await checkDatabaseHealth();
  if (!dbHealth.connected) {
    await ensureMemoryStoreHydrated();
  }
  const cacheStatus = cache.getStatus();
  const persistence = getPersistenceStatus();

  const databaseEngine = dbHealth.connected
    ? 'PostgreSQL 16'
    : persistence.driveSync.configured
      ? 'Local Disk + Google Drive Sync'
      : 'Local Disk Snapshot (JSON)';

  return NextResponse.json(
    {
      status: dbHealth.connected ? 'healthy' : 'fallback_memory',
      timestamp: new Date().toISOString(),
      database: {
        engine: databaseEngine,
        connected: dbHealth.connected,
        latencyMs: dbHealth.latencyMs,
        serverTime: dbHealth.serverTime,
      },
      cache: {
        engine: cacheStatus.isRedisConnected ? 'Redis 7' : 'In-Memory Cache (Fallback)',
        connected: cacheStatus.isRedisConnected,
        cachedKeys: cacheStatus.memoryKeysCount,
      },
      persistence,
    },
    { status: 200 }
  );
}
