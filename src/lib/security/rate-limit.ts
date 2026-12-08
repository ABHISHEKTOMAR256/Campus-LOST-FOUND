const buckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests = 30,
  windowMs = 60_000
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const timestamps = buckets.get(key) || [];
  const valid = timestamps.filter((t) => now - t < windowMs);

  if (valid.length >= maxRequests) {
    buckets.set(key, valid);
    return { allowed: false, remaining: 0 };
  }

  valid.push(now);
  buckets.set(key, valid);
  return { allowed: true, remaining: maxRequests - valid.length };
}
