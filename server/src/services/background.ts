// server/src/services/background.ts

import { waitUntil } from "@vercel/functions";

import { logger } from "../logger.js";

/**
 * Lets work finish after the response has been sent. On Vercel, a function may
 * otherwise be frozen as soon as it has responded. Elsewhere `waitUntil` does
 * nothing, and the work simply continues.
 */
export function runInBackground(work: Promise<unknown>, failureMessage: string): void {
  waitUntil(work.catch((err: unknown) => logger.error({ err }, failureMessage)));
}
