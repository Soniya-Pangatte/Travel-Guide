const Redis = require('ioredis');
const { logger } = require('../utils/logger');

const DEFAULT_MAX_ENTRIES = 500;

class TTLCache {
  constructor(maxEntries = DEFAULT_MAX_ENTRIES) {
    this.maxEntries = maxEntries;
    this.store = new Map();
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key, value, ttlMs = 20 * 60 * 1000) {
    if (this.store.size >= this.maxEntries && !this.store.has(key)) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) this.store.delete(oldestKey);
    }
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }

  deleteByPrefix(prefix) {
    for (const key of this.store.keys()) {
      if (String(key).startsWith(prefix)) {
        this.store.delete(key);
      }
    }
  }

  clear() {
    this.store.clear();
  }
}

const publicCache = new TTLCache(400);
const weatherCache = new TTLCache(300);
const routeCache = new TTLCache(300);

let redisClient = null;
let injectedRedisClient = null;
let redisErrorLogged = false;

function initRedisIfConfigured() {
  if (injectedRedisClient) return injectedRedisClient;
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl || process.env.DISABLE_REDIS === 'true') return null;
  if (redisClient) return redisClient;

  try {
    redisClient = new Redis(redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout: 1500,
      enableOfflineQueue: false,
    });
    redisClient.on('error', (err) => {
      if (!redisErrorLogged) {
        redisErrorLogged = true;
        logger.warn({ err: err.message }, 'Redis unavailable; falling back to in-memory TTL cache');
      }
    });
    redisClient.on('ready', () => {
      redisErrorLogged = false;
      logger.info('Redis cache connected');
    });
    redisClient.connect().catch(() => {});
  } catch (err) {
    logger.warn({ err: err.message }, 'Redis initialization skipped; using in-memory TTL cache');
    redisClient = null;
  }
  return redisClient;
}

function getActiveRedis() {
  if (injectedRedisClient) return injectedRedisClient;
  const client = initRedisIfConfigured();
  if (!client || client.status !== 'ready') return null;
  return client;
}

async function getJson(key) {
  const client = getActiveRedis();
  if (client) {
    try {
      const raw = await client.get(key);
      if (raw !== null && raw !== undefined) {
        return JSON.parse(raw);
      }
    } catch (err) {
      logger.warn({ key, err: err.message }, 'Redis GET failed; falling back to L1 memory cache');
    }
  }
  return publicCache.get(key);
}

async function setJson(key, value, ttlSeconds = 300) {
  publicCache.set(key, value, ttlSeconds * 1000);
  const client = getActiveRedis();
  if (client) {
    try {
      await client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch (err) {
      logger.warn({ key, err: err.message }, 'Redis SET failed; stored in L1 memory cache');
    }
  }
}

async function delByPrefix(prefix) {
  publicCache.deleteByPrefix(prefix);
  const client = getActiveRedis();
  if (client) {
    try {
      if (typeof client.scanStream === 'function') {
        const keys = await new Promise((resolve, reject) => {
          const collected = [];
          const stream = client.scanStream({ match: `${prefix}*`, count: 100 });
          stream.on('data', (batch) => collected.push(...batch));
          stream.on('end', () => resolve(collected));
          stream.on('error', reject);
        });
        if (keys.length) await client.del(...keys);
      } else if (typeof client.keys === 'function') {
        const keys = await client.keys(`${prefix}*`);
        if (keys.length) await client.del(...keys);
      }
    } catch (err) {
      logger.warn({ prefix, err: err.message }, 'Redis invalidation failed; L1 memory invalidated');
    }
  }
}

function setRedisClientForTest(client) {
  injectedRedisClient = client;
}

function getCacheStatus() {
  const client = getActiveRedis();
  return {
    backend: client ? 'redis' : 'memory-fallback',
    connected: Boolean(client),
    l1Entries: publicCache.store.size,
  };
}

async function closeCacheConnections() {
  if (redisClient) {
    await redisClient.quit().catch(() => {});
    redisClient = null;
  }
}

module.exports = {
  TTLCache,
  publicCache,
  weatherCache,
  routeCache,
  getJson,
  setJson,
  delByPrefix,
  setRedisClientForTest,
  getCacheStatus,
  closeCacheConnections,
};
