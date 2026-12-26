// server/src/routes/auth.routes.ts

import { Router } from "express";

import * as authController from "../controllers/auth.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import {
  authIpLimiter,
  changePasswordLimiter,
  loginAccountLimiter,
  loginLimiter,
  requestEmailIpLimiter,
  requestEmailLimiter,
} from "../middlewares/rate-limit.js";
import { validate } from "../middlewares/validate.js";
import {
  acceptInviteSchema,
  changePasswordSchema,
  completeRegistrationSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "../schemas/auth.schema.js";

const router = Router();

// Public
router.get("/options", authController.getOptions);
router.post(
  "/login",
  authIpLimiter,
  validate(loginSchema),
  loginLimiter,
  loginAccountLimiter,
  authController.login
);
router.post(
  "/register",
  requestEmailIpLimiter,
  validate(registerSchema),
  requestEmailLimiter,
  authController.register
);
router.post(
  "/complete-registration",
  authIpLimiter,
  validate(completeRegistrationSchema),
  authController.completeRegistration
);
router.post(
  "/accept-invite",
  authIpLimiter,
  validate(acceptInviteSchema),
  authController.acceptInvite
);
router.post(
  "/forgot-password",
  requestEmailIpLimiter,
  validate(forgotPasswordSchema),
  requestEmailLimiter,
  authController.forgotPassword
);
router.post(
  "/reset-password",
  authIpLimiter,
  validate(resetPasswordSchema),
  authController.resetPassword
);

// Protected
router.get("/me", authMiddleware, authController.getCurrentUser);
router.post(
  "/change-password",
  authMiddleware,
  changePasswordLimiter,
  validate(changePasswordSchema),
  authController.changePassword
);

export default router;
