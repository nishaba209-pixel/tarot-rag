/**
 * A simple per-visitor rate limit, so one person (or a bot) can't burn
 * through the free AI quota for everyone.
 *
 * How it works: remember the times of each visitor's recent requests, keyed by
 * IP address. If there are already RATE_LIMIT_MAX requests inside the last
 * RATE_LIMIT_WINDOW_MINUTES, refuse the new one ("sliding window").
 *
 * LIMITATION, worth knowing: this memory lives inside one serverless
 * instance. Vercel may run several instances, and restarts them, so the limit
 * is "best effort". For a strict limit, store the counters in a shared
 * database such as Upstash Redis (free tier, one-click on Vercel). The rest of
 * the app would not need to change.
 */
const MAX = Number(process.env.RATE_LIMIT_MAX) || 5;
const WINDOW_MS = (Number(process.env.RATE_LIMIT_WINDOW_MINUTES) || 10) * 60_000;

const hits = new Map<string, number[]>();

export function checkRateLimit(key: string): { ok: true } | { ok: false; retryAfterSeconds: number } {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);

  if (recent.length >= MAX) {
    hits.set(key, recent);
    const retryAfterSeconds = Math.ceil((recent[0] + WINDOW_MS - now) / 1000);
    return { ok: false, retryAfterSeconds };
  }

  recent.push(now);
  hits.set(key, recent);

  // Housekeeping: stop the map growing forever on a long-lived instance.
  if (hits.size > 10_000) {
    for (const [k, times] of hits) if (times.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
  }
  return { ok: true };
}
