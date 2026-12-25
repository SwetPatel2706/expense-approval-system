// server/src/middlewares/rate-limit-store.ts

import { createHmac } from "node:crypto";
import type { ClientRateLimitInfo, Options, Store } from "express-rate-limit";

import { env } from "../config/env.config.js";
import prisma from "../db.js";

/** Share of requests that also delete expired counters. */
const CLEANUP_PROBABILITY = 0.01;

/** Keeps counters in Postgres, so that limits hold across API instances and restarts. */
export class PostgresRateLimitStore implements Store {
  /** Tells express-rate-limit that other instances see the same counters. */
  readonly localKeys = false;
  private windowMs = 0;

  constructor(readonly prefix: string) {}

  init(options: Options): void {
    this.windowMs = options.windowMs;
  }

  async increment(key: string): Promise<ClientRateLimitInfo> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + this.windowMs);

    if (Math.random() < CLEANUP_PROBABILITY) {
      await prisma.rateLimit.deleteMany({ where: { expiresAt: { lt: now } } });
    }

    const [row] = await prisma.$queryRaw<{ hits: number; expiresAt: Date }[]>`
      INSERT INTO "RateLimit" AS r ("key", "hits", "expiresAt")
      VALUES (${this.hash(key)}, 1, ${expiresAt})
      ON CONFLICT ("key") DO UPDATE SET
        "hits" = CASE WHEN r."expiresAt" <= ${now} THEN 1 ELSE r."hits" + 1 END,
        "expiresAt" = CASE WHEN r."expiresAt" <= ${now} THEN ${expiresAt} ELSE r."expiresAt" END
      RETURNING "hits", "expiresAt"`;

    return { totalHits: row.hits, resetTime: row.expiresAt };
  }

  async decrement(key: string): Promise<void> {
    await prisma.rateLimit.updateMany({
      where: { key: this.hash(key), hits: { gt: 0 } },
      data: { hits: { decrement: 1 } },
    });
  }

  async resetKey(key: string): Promise<void> {
    await prisma.rateLimit.deleteMany({ where: { key: this.hash(key) } });
  }

  private hash(key: string): string {
    return createHmac("sha256", env.JWT_SECRET).update(`${this.prefix}:${key}`).digest("base64url");
  }
}
