// server/src/routes/auth.routes.ts

import { Router } from "express";
import { z } from "zod";

import { validateCredentials, signToken } from "../services/auth.service.js";
import { AppError } from "../errors/app-error.js";
import { ERROR_CODE } from "../errors/error-codes.js";
import { HTTP_STATUS } from "../constants/http-status.js";
import { asyncHandler } from "../middlewares/async-handler.js";
import { validate } from "../middlewares/validate.js";

const router = Router();

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

/**
 * POST /auth/login
 * Public — no authMiddleware applied here.
 *
 * Body: { email: string, password: string }
 * Response: { token: string, user: SafeUser }
 */
router.post(
  "/login",
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as z.infer<typeof loginSchema>;

    const user = await validateCredentials(email, password);

    if (!user) {
      throw new AppError(
        "Invalid email or password",
        HTTP_STATUS.UNAUTHORIZED,
        ERROR_CODE.AUTH_UNAUTHORIZED
      );
    }

    const token = signToken(user);

    res.status(HTTP_STATUS.OK).json({
      token,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        companyId: user.companyId,
      },
    });
  })
);

export default router;
