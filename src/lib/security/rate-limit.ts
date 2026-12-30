type Bucket = { hits: number[] };

const globalStore = globalThis as unknown as { __zuvRate?: Map<string, Bucket> };
const store: Map<string, Bucket> = (globalStore.__zuvRate ??= new Map());

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

/**
 * In-memory sliding-window limiter. Suitable as a fast first line of defence
 * per instance; login also has a database-backed account lockout.
 */
export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): RateLimitResult {
  const bucket = store.get(key) ?? { hits: [] };
  const cutoff = now - windowMs;
  bucket.hits = bucket.hits.filter((t) => t > cutoff);
  if (bucket.hits.length >= limit) {
    const oldest = bucket.hits[0] ?? now;
    store.set(key, bucket);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
    };
  }
  bucket.hits.push(now);
  store.set(key, bucket);
  // opportunistic cleanup to bound memory
  if (store.size > 5000) {
    for (const [k, b] of store) {
      if (b.hits.every((t) => t <= cutoff)) store.delete(k);
    }
  }
  return {
    allowed: true,
    remaining: Math.max(0, limit - bucket.hits.length),
    retryAfterSeconds: 0,
  };
}

export function resetRateLimit(key?: string) {
  if (key) store.delete(key);
  else store.clear();
}
