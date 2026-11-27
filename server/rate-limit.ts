export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

export class SlidingWindowLimiter {
  private readonly hits = new Map<string, number[]>();

  check(key: string, limit: number, windowMs: number, nowMs = Date.now()): RateLimitResult {
    const cutoff = nowMs - windowMs;
    const prev = this.hits.get(key) ?? [];
    const recent = prev.filter((t) => t > cutoff);

    if (recent.length >= limit) {
      const oldest = recent[0] ?? nowMs;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
      this.hits.set(key, recent);
      return { allowed: false, remaining: 0, retryAfterSec };
    }

    recent.push(nowMs);
    this.hits.set(key, recent);
    return { allowed: true, remaining: Math.max(0, limit - recent.length), retryAfterSec: 0 };
  }

  clear(): void {
    this.hits.clear();
  }
}
