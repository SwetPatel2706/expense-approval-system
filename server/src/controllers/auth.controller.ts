import type { Request, Response } from "express";
import { HTTP_STATUS } from "../constants/http-status.js";
import { AppError } from "../errors/app-error.js";
import { ERROR_CODE } from "../errors/error-codes.js";
import { asyncHandler } from "../middlewares/async-handler.js";
import * as authService from "../services/auth.service.js";
import { isEmailEnabled } from "../services/email.service.js";
import * as passwordService from "../services/password.service.js";

/**
 * GET /auth/options
 * Tells the client which sign-in features this server supports.
 */
export const getOptions = (_req: Request, res: Response) => {
  res.status(HTTP_STATUS.OK).json({ emailEnabled: isEmailEnabled });
};

/**
 * POST /auth/login
 */
export const login = asyncHandler(async (req: Request, res: Response) => {
  const session = await authService.login(req.body.email, req.body.password);

  if (!session) {
    throw new AppError(
      "Invalid email or password",
      HTTP_STATUS.UNAUTHORIZED,
      ERROR_CODE.AUTH_UNAUTHORIZED
    );
  }

  res.status(HTTP_STATUS.OK).json(session);
});

/**
 * POST /auth/register
 * Creates a new company with the caller as its admin, or, if this server sends
 * email, a confirmation link for it (202).
 */
export const register = asyncHandler(async (req: Request, res: Response) => {
  const session = await authService.register(req.body);
  if (session) {
    res.status(HTTP_STATUS.CREATED).json(session);
  } else {
    res.status(HTTP_STATUS.ACCEPTED).json({ emailSent: true });
  }
});

/**
 * POST /auth/complete-registration
 * Creates the account behind a confirmation link and signs its owner in.
 */
export const completeRegistration = asyncHandler(async (req: Request, res: Response) => {
  res.status(HTTP_STATUS.CREATED).json(await authService.completeRegistration(req.body));
});

/**
 * POST /auth/accept-invite
 * Creates the invited user's account and signs them in.
 */
export const acceptInvite = asyncHandler(async (req: Request, res: Response) => {
  res.status(HTTP_STATUS.CREATED).json(await authService.acceptInvite(req.body));
});

/**
 * POST /auth/forgot-password
 * Always 202, whether or not the address has an account.
 */
export const forgotPassword = asyncHandler((req: Request, res: Response) => {
  passwordService.requestPasswordReset(req.body.email);
  res.status(HTTP_STATUS.ACCEPTED).json({ emailSent: true });
});

/**
 * POST /auth/reset-password
 */
export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  await passwordService.resetPassword(req.body);
  res.status(HTTP_STATUS.NO_CONTENT).end();
});

/**
 * POST /auth/change-password
 * Signs the user out on other devices and returns a new session for this one.
 */
export const changePassword = asyncHandler(async (req: Request, res: Response) => {
  res.status(HTTP_STATUS.OK).json(await passwordService.changePassword(req.body, req.auth));
});

/**
 * GET /auth/me
 * Used by the client to restore a session after a page reload.
 */
export const getCurrentUser = (_req: Request, res: Response) => {
  res.status(HTTP_STATUS.OK).json(res.locals["user"]);
};
