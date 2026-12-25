// server/src/logger.ts

import { pino } from "pino";

import { env } from "./config/env.config.js";

/** Writes one JSON object per line. Never pass request bodies: they hold passwords and tokens. */
export const logger = pino({ level: env.LOG_LEVEL });
