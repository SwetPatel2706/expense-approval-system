// server/src/middlewares/request-logger.ts

import { randomUUID } from "node:crypto";
import { pinoHttp } from "pino-http";

import { logger } from "../logger.js";

/**
 * Gives every request an id, returned as X-Request-Id, and logs its outcome.
 * Headers, query strings and bodies are left out: they can hold tokens,
 * passwords and names.
 */
export const requestLogger = pinoHttp({
  logger,
  genReqId: (_req, res) => {
    const id = randomUUID();
    res.setHeader("X-Request-Id", id);
    return id;
  },
  serializers: {
    req: (req: { id: unknown; method: string; url: string }) => ({
      id: req.id,
      method: req.method,
      path: req.url.split("?")[0],
    }),
    res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
  },
  customProps: (req) => ({ userId: "auth" in req ? (req.auth as { userId: string }).userId : undefined }),
  customLogLevel: (req, res, err) => {
    if (err || res.statusCode >= 500) return "error";
    return req.url === "/health" ? "debug" : "info";
  },
});
