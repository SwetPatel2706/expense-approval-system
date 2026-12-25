// server/src/routes/auth.routes.ts

import { Router } from "express";

import * as authController from "../controllers/auth.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { authIpLimiter, loginEmailLimiter, registerLimiter } from "../middlewares/rate-limit.js";
import { validate } from "../middlewares/validate.js";
import { acceptInviteSchema, loginSchema, registerSchema } from "../schemas/auth.schema.js";

const router = Router();

// Public
router.post(
  "/login",
  authIpLimiter,
  validate(loginSchema),
  loginEmailLimiter,
  authController.login
);
router.post("/register", registerLimiter, validate(registerSchema), authController.register);
router.post(
  "/accept-invite",
  authIpLimiter,
  validate(acceptInviteSchema),
  authController.acceptInvite
);

// Protected
router.get("/me", authMiddleware, authController.getCurrentUser);

export default router;
