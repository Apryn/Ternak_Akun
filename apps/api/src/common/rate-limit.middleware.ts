import { Injectable, type NestMiddleware } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";

interface Bucket {
  count: number;
  resetAt: number;
}

@Injectable()
export class RateLimitMiddleware implements NestMiddleware {
  private readonly buckets = new Map<string, Bucket>();

  use(req: Request, res: Response, next: NextFunction): void {
    const now = Date.now();
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const path = req.path || "/";

    const isLogin = path.startsWith("/auth/login");
    const isAi = path.startsWith("/ai");
    const limit = isLogin ? 30 : isAi ? 45 : 300;
    const windowMs = 60_000;
    const key = `${ip}:${isLogin ? "login" : isAi ? "ai" : "api"}`;

    let bucket = this.buckets.get(key);
    if (!bucket || now >= bucket.resetAt) {
      bucket = { count: 0, resetAt: now + windowMs };
      this.buckets.set(key, bucket);
    }

    bucket.count += 1;
    res.setHeader("X-RateLimit-Limit", String(limit));
    res.setHeader("X-RateLimit-Remaining", String(Math.max(0, limit - bucket.count)));

    if (bucket.count > limit) {
      const retryAfter = Math.ceil((bucket.resetAt - now) / 1000);
      res.setHeader("Retry-After", String(retryAfter));
      res.status(429).json({
        success: false,
        data: null,
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message: `Too many requests. Please retry after ${retryAfter}s.`,
        },
        meta: {
          requestId: (req.headers["x-request-id"] as string) || "rate-limit",
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    // Periodic cleanup to keep memory bounded
    if (this.buckets.size > 5000) {
      for (const [k, b] of this.buckets.entries()) {
        if (now >= b.resetAt) this.buckets.delete(k);
      }
    }

    next();
  }
}
