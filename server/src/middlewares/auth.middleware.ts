// server/src/middlewares/auth.middleware.ts

import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

import { AppError } from "../errors/app-error.js";
import { ERROR_CODE } from "../errors/error-codes.js";
import { HTTP_STATUS } from "../constants/http-status.js";
import { env } from "../config/env.config.js";
import type { AuthRole } from "../auth.types.js";
import type { TokenPayload } from "../services/auth.service.js";

const ALLOWED_ROLES: ReadonlySet<AuthRole> = new Set([
  "EMPLOYEE",
  "MANAGER",
  "ADMIN",
]);

/**
 * JWT authentication middleware.
 *
 * Reads `Authorization: Bearer <token>` from the request header,
 * verifies the token using JWT_SECRET, and populates `req.auth`
 * with the verified payload.
 *
 * Throws AUTH_UNAUTHORIZED (401) if the header is missing.
 * Throws AUTH_INVALID_TOKEN (401) if the token is malformed or expired.
 */
export function authMiddleware(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new AppError(
      "Missing or malformed Authorization header. Expected: Bearer <token>",
      HTTP_STATUS.UNAUTHORIZED,
      ERROR_CODE.AUTH_UNAUTHORIZED
    );
  }

  const token = authHeader.slice(7); // strip "Bearer "

  let payload: TokenPayload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET) as TokenPayload;
  } catch (err) {
    const message =
      err instanceof jwt.TokenExpiredError
        ? "Token has expired"
        : "Invalid token";

    throw new AppError(
      message,
      HTTP_STATUS.UNAUTHORIZED,
      ERROR_CODE.AUTH_INVALID_TOKEN
    );
  }

  // Validate the role embedded in the token
  const role = payload.role as AuthRole;
  if (!ALLOWED_ROLES.has(role)) {
    throw new AppError(
      "Token contains an unrecognised role",
      HTTP_STATUS.UNAUTHORIZED,
      ERROR_CODE.AUTH_INVALID_TOKEN
    );
  }

  req.auth = {
    userId: payload.sub,
    email: payload.email,
    companyId: payload.companyId,
    role,
  };

  next();
}

export function requireAnyRole(roles: AuthRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      // Safety check — should always have auth after authMiddleware
      throw new AppError(
        "Missing authentication context",
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODE.INTERNAL_SERVER_ERROR
      );
    }

    if (!roles.includes(req.auth.role)) {
      throw new AppError(
        `Requires one of roles: ${roles.join(", ")}`,
        HTTP_STATUS.FORBIDDEN,
        ERROR_CODE.AUTH_FORBIDDEN
      );
    }

    next();
  };
}
