/**
 * EduConnect SaaS - High-Performance Cache Layer (Redis 7 with In-Memory Fallback)
 * Location: src/lib/db/redis.ts
 */

import Redis from 'ioredis';

const MAX_MEMORY_CACHE_ENTRIES = 500;

class CacheService {
  private redis: Redis | null = null;
  private memoryCache: Map<string, { data: string; expiry: number }> = new Map();
  private isConnected = false;

  constructor() {
    const hasExplicitRedis = Boolean(process.env.REDIS_URL);
    const redisUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
    try {
      this.redis = new Redis(redisUrl, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        connectTimeout: Number(process.env.REDIS_CONNECT_TIMEOUT_MS || 3000),
        enableOfflineQueue: false,
        tls: redisUrl.startsWith('rediss://') ? { rejectUnauthorized: false } : undefined,
        retryStrategy: (times) => {
          if (!hasExplicitRedis || times > 2) return null;
          return 1000;
        },
      });

      this.redis.on('connect', () => {
        this.isConnected = true;
      });

      this.redis.on('close', () => {
        this.isConnected = false;
      });

      this.redis.on('error', () => {
        this.isConnected = false;
      });

      this.redis.connect().catch(() => {
        this.isConnected = false;
      });
    } catch {
      this.isConnected = false;
    }
  }

  private pruneMemoryCache(): void {
    if (this.memoryCache.size <= MAX_MEMORY_CACHE_ENTRIES) return;
    const now = Date.now();
    for (const [key, item] of Array.from(this.memoryCache.entries())) {
      if (now > item.expiry) {
        this.memoryCache.delete(key);
      }
    }
    while (this.memoryCache.size > MAX_MEMORY_CACHE_ENTRIES) {
      const oldestKey = this.memoryCache.keys().next().value;
      if (!oldestKey) break;
      this.memoryCache.delete(oldestKey);
    }
  }

  public async get<T>(key: string): Promise<T | null> {
    try {
      if (this.isConnected && this.redis) {
        const val = await this.redis.get(key);
        return val ? JSON.parse(val) : null;
      }
    } catch {
      // Fallback to in-memory cache
    }

    const item = this.memoryCache.get(key);
    if (!item) return null;
    if (Date.now() > item.expiry) {
      this.memoryCache.delete(key);
      return null;
    }
    return JSON.parse(item.data);
  }

  public async set(key: string, value: any, ttlSeconds = 300): Promise<void> {
    const serialized = JSON.stringify(value);
    try {
      if (this.isConnected && this.redis) {
        await this.redis.setex(key, ttlSeconds, serialized);
        return;
      }
    } catch {
      // Fallback to in-memory cache
    }

    this.memoryCache.set(key, {
      data: serialized,
      expiry: Date.now() + ttlSeconds * 1000,
    });
    this.pruneMemoryCache();
  }

  public async del(key: string): Promise<void> {
    try {
      if (this.isConnected && this.redis) {
        await this.redis.del(key);
      }
    } catch {
      // Ignore
    }
    this.memoryCache.delete(key);
  }

  /**
   * Non-blocking pattern invalidation using Redis SCAN instead of KEYS.
   */
  public async invalidatePattern(pattern: string): Promise<void> {
    try {
      if (this.isConnected && this.redis) {
        let cursor = '0';
        do {
          const [nextCursor, keys] = await this.redis.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
          cursor = nextCursor;
          if (keys.length > 0) {
            await this.redis.del(...keys);
          }
        } while (cursor !== '0');
      }
    } catch {
      // Ignore
    }

    const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    const regex = new RegExp(`^${escaped}$`);
    for (const key of Array.from(this.memoryCache.keys())) {
      if (regex.test(key)) {
        this.memoryCache.delete(key);
      }
    }
  }

  public getStatus(): { isRedisConnected: boolean; memoryKeysCount: number } {
    return {
      isRedisConnected: this.isConnected,
      memoryKeysCount: this.memoryCache.size,
    };
  }
}

const globalForCache = globalThis as unknown as { __educonnectCache?: CacheService };
export const cache = globalForCache.__educonnectCache || (globalForCache.__educonnectCache = new CacheService());
