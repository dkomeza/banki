import { getLogger } from "@logtape/logtape";
import type { MiddlewareHandler } from "hono";
import { clientIp } from "./client-ip";
import { apiError } from "./errors";

const logger = getLogger(["banki", "auth"]);

export type RateLimitDecision = { allowed: true } | { allowed: false; retryAfterSeconds: number };

export type RateLimiter = {
  /** Records one attempt for `key` and says whether it is allowed. */
  consume: (key: string) => RateLimitDecision;
};

/**
 * An in-memory, per-key limit of `max` attempts per window. A key's window
 * starts at its first attempt; refused attempts aren't counted, so they don't
 * push the end of the window back.
 */
export function createRateLimiter({
  max,
  windowMs,
  now = Date.now,
}: {
  max: number;
  windowMs: number;
  now?: () => number;
}): RateLimiter {
  const windows = new Map<string, { startedAt: number; count: number }>();

  return {
    consume(key) {
      const time = now();
      for (const [other, window] of windows) {
        if (time - window.startedAt >= windowMs) windows.delete(other);
      }

      const window = windows.get(key);
      if (window === undefined) {
        windows.set(key, { startedAt: time, count: 1 });
        return { allowed: true };
      }
      if (window.count < max) {
        window.count += 1;
        return { allowed: true };
      }
      return {
        allowed: false,
        retryAfterSeconds: Math.ceil((window.startedAt + windowMs - time) / 1000),
      };
    },
  };
}

/**
 * Middleware that counts each request against `limiter` by client IP, and
 * answers 429 `rate_limited` with `Retry-After` once it refuses, logging
 * `what` ("Invite check") with the IP.
 */
export const limitByClientIp =
  (limiter: RateLimiter, what: string): MiddlewareHandler =>
  async (c, next) => {
    const ip = clientIp(c) ?? "unknown";
    const decision = limiter.consume(ip);
    if (decision.allowed) return next();
    logger.warning(`${what} rate limited for {ip}`, { ip });
    c.header("Retry-After", String(decision.retryAfterSeconds));
    return c.json(apiError("rate_limited", "Too many attempts. Try again later."), 429);
  };
