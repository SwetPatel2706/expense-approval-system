// server/src/middlewares/rate-limit.ts

import type { NextFunction, Request, Response } from "express";
import { ipKeyGenerator, rateLimit, type Options } from "express-rate-limit";

import { HTTP_STATUS } from "../constants/http-status.js";
import { AppError } from "../errors/app-error.js";
import { ERROR_CODE } from "../errors/error-codes.js";
import { PostgresRateLimitStore } from "./rate-limit-store.js";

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

const getIp = (req: Request) => ipKeyGenerator(req.ip ?? "");

function createLimiter(name: string, options: Partial<Options>) {
  return rateLimit({
    windowMs: FIFTEEN_MINUTES,
    standardHeaders: true,
    legacyHeaders: false,
    handler: rejectRequest,
    keyGenerator: getIp,
    store: new PostgresRateLimitStore(name),
    ...options,
  });
}

/** Failed login, invite and reset attempts from one IP address. */
export const authIpLimiter = createLimiter("auth-ip", {
  limit: 20,
  skipSuccessfulRequests: true,
});

// The limiters below that use `req.body.email` must run after body validation.

/** Failed logins against one account from one IP address. */
export const loginLimiter = createLimiter("login", {
  limit: 5,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `${getIp(req)}|${req.body.email}`,
});

/**
 * Failed logins against one account from anywhere. This stops guessing from many
 * addresses. It is high, because a low limit would let anyone lock a user out.
 */
export const loginAccountLimiter = createLimiter("login-account", {
  limit: 100,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => req.body.email,
});

/** Sign-ups and reset requests from one IP address, successful or not. */
export const requestEmailIpLimiter = createLimiter("request-email-ip", { limit: 10 });

/** Emails that anyone can have sent to one address. */
export const requestEmailLimiter = createLimiter("request-email", {
  limit: 5,
  keyGenerator: (req) => req.body.email,
});

/** Invitations from one admin. Must run after authentication. */
export const inviteLimiter = createLimiter("invite", {
  limit: 50,
  keyGenerator: (req) => req.auth.userId,
});

/** Wrong current passwords when changing a password. Must run after authentication. */
export const changePasswordLimiter = createLimiter("change-password", {
  limit: 5,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => req.auth.userId,
});
