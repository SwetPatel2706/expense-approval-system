import type { Request, Response } from "express";
import { HTTP_STATUS } from "../constants/http-status.js";
import { AppError } from "../errors/app-error.js";
import { ERROR_CODE } from "../errors/error-codes.js";
import { asyncHandler } from "../middlewares/async-handler.js";
import type { AcceptInviteBody, LoginBody, RegisterBody } from "../schemas/auth.schema.js";
import * as authService from "../services/auth.service.js";
import type { SafeUser } from "../services/auth.service.js";

function toSession(user: SafeUser) {
  return { token: authService.signToken(user), user };
}

/**
 * POST /auth/login
 */
export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body as LoginBody;
  const user = await authService.validateCredentials(email, password);

  if (!user) {
    throw new AppError(
      "Invalid email or password",
      HTTP_STATUS.UNAUTHORIZED,
      ERROR_CODE.AUTH_UNAUTHORIZED
    );
  }

  res.status(HTTP_STATUS.OK).json(toSession(user));
});

/**
 * POST /auth/register
 * Creates a new company with the caller as its admin.
 */
export const register = asyncHandler(async (req: Request, res: Response) => {
  const user = await authService.registerCompanyAdmin(req.body as RegisterBody);
  res.status(HTTP_STATUS.CREATED).json(toSession(user));
});

/**
 * POST /auth/accept-invite
 * Creates the invited user's account and signs them in.
 */
export const acceptInvite = asyncHandler(async (req: Request, res: Response) => {
  const user = await authService.acceptInvite(req.body as AcceptInviteBody);
  res.status(HTTP_STATUS.CREATED).json(toSession(user));
});

/**
 * GET /auth/me
 * Used by the client to restore a session after a page reload.
 */
export const getCurrentUser = asyncHandler(async (req: Request, res: Response) => {
  const user = await authService.findActiveUser(req.auth.userId);
  res.status(HTTP_STATUS.OK).json(user);
});
