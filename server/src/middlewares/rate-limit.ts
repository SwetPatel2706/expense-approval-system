// server/src/middlewares/rate-limit.ts

import type { NextFunction, Request, Response } from "express";
import { rateLimit } from "express-rate-limit";

import { HTTP_STATUS } from "../constants/http-status.js";
import { AppError } from "../errors/app-error.js";
import { ERROR_CODE } from "../errors/error-codes.js";

const FIFTEEN_MINUTES = 15 * 60 * 1000;

function rejectRequest(_req: Request, _res: Response, next: NextFunction) {
  next(
    new AppError(
      "Too many attempts. Please try again later.",
      HTTP_STATUS.TOO_MANY_REQUESTS,
      ERROR_CODE.RATE_LIMITED
    )
  );
}

// Counters live in memory, so each server instance enforces its own limit.
// Use a shared store (e.g. Redis) if the API runs on many instances.
const shared = {
  windowMs: FIFTEEN_MINUTES,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rejectRequest,
} as const;

/** Failed login, sign-up and invite attempts from one IP address. */
export const authIpLimiter = rateLimit({
  ...shared,
  limit: 20,
  skipSuccessfulRequests: true,
});

/** Failed logins against one account. Must run after body validation. */
export const loginEmailLimiter = rateLimit({
  ...shared,
  limit: 5,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `email:${req.body.email}`,
});

/** Accounts created from one IP address, successful or not. */
export const registerLimiter = rateLimit({
  ...shared,
  limit: 10,
});
