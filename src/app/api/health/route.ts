import { NextResponse } from 'next/server';
import { checkDatabaseHealth } from '@/lib/db/client';
import { cache } from '@/lib/db/redis';

export const dynamic = 'force-dynamic';

export async function GET() {
  const dbHealth = await checkDatabaseHealth();
  const cacheStatus = cache.getStatus();

  return NextResponse.json(
    {
      status: dbHealth.connected ? 'healthy' : 'fallback_memory',
      timestamp: new Date().toISOString(),
      database: {
        engine: dbHealth.connected ? 'PostgreSQL 16' : 'Server In-Memory Store (Fallback)',
        connected: dbHealth.connected,
        latencyMs: dbHealth.latencyMs,
        serverTime: dbHealth.serverTime,
      },
      cache: {
        engine: cacheStatus.isRedisConnected ? 'Redis 7' : 'In-Memory Cache (Fallback)',
        connected: cacheStatus.isRedisConnected,
        cachedKeys: cacheStatus.memoryKeysCount,
      },
    },
    { status: 200 }
  );
}
