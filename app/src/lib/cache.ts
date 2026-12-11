/**
 * Small per-tab cache for public/reference data.
 * Includes request coalescing and bounded memory use. This is not a
 * distributed cache and must never be used as an authorization boundary.
 */
interface CacheEntry<T> {
  data: T;
  timestamp: number;
  expiresAt: number;
}

class SimpleCache {
  private cache = new Map<string, CacheEntry<unknown>>();
  private inFlight = new Map<string, Promise<unknown>>();
  private defaultTTL = 5 * 60 * 1000;
  private readonly maxEntries = 300;

  set<T>(key: string, data: T, ttlMs: number = this.defaultTTL): void {
    const now = Date.now();
    this.cache.delete(key);
    this.cache.set(key, { data, timestamp: now, expiresAt: now + Math.max(0, ttlMs) });
    this.evictOverflow();
  }

  get<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() >= entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    this.cache.delete(key);
    this.cache.set(key, entry);
    return entry.data as T;
  }

  private hasFreshEntry(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;
    if (Date.now() >= entry.expiresAt) {
      this.cache.delete(key);
      return false;
    }
    this.cache.delete(key);
    this.cache.set(key, entry);
    return true;
  }

  async getOrLoad<T>(key: string, loader: () => Promise<T>, ttlMs: number = this.defaultTTL): Promise<T> {
    if (this.hasFreshEntry(key)) return this.get<T>(key) as T;

    const pending = this.inFlight.get(key) as Promise<T> | undefined;
    if (pending) return pending;

    const request = loader()
      .then(data => {
        this.set(key, data, ttlMs);
        return data;
      })
      .finally(() => {
        this.inFlight.delete(key);
      });
    this.inFlight.set(key, request);
    return request;
  }

  has(key: string): boolean {
    return this.hasFreshEntry(key);
  }

  delete(key: string): void {
    this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }

  invalidatePrefix(prefix: string): void {
    for (const key of this.cache.keys()) {
      if (key.startsWith(prefix)) this.cache.delete(key);
    }
  }

  cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now >= entry.expiresAt) this.cache.delete(key);
    }
  }

  private evictOverflow(): void {
    while (this.cache.size > this.maxEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey === undefined) return;
      this.cache.delete(oldestKey);
    }
  }

  static generateKey(prefix: string, params: Record<string, unknown>): string {
    const sortedParams = Object.keys(params)
      .sort()
      .filter(key => params[key] !== undefined && params[key] !== null && params[key] !== '')
      .map(key => `${key}=${JSON.stringify(params[key])}`)
      .join('&');
    return `${prefix}:${sortedParams}`;
  }
}

export const apiCache = new SimpleCache();
export { SimpleCache };

export const CACHE_KEYS = {
  HOMEPAGE_DATA: 'homepage',
  CATEGORIES: 'categories',
  LISTINGS: 'listings',
  REPAIR_SHOPS: 'repair_shops',
  FEATURED_LISTINGS: 'featured_listings',
};

export function invalidateHomepageCache(): void {
  apiCache.invalidatePrefix(CACHE_KEYS.HOMEPAGE_DATA);
  apiCache.invalidatePrefix(CACHE_KEYS.FEATURED_LISTINGS);
  apiCache.invalidatePrefix(CACHE_KEYS.LISTINGS);
}

export function invalidateListingsCache(): void {
  apiCache.invalidatePrefix(CACHE_KEYS.LISTINGS);
  apiCache.invalidatePrefix(CACHE_KEYS.FEATURED_LISTINGS);
  apiCache.invalidatePrefix(CACHE_KEYS.HOMEPAGE_DATA);
}

if (typeof window !== 'undefined') {
  window.setInterval(() => apiCache.cleanup(), 5 * 60 * 1000);
}
