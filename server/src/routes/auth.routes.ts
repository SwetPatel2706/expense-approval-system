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

/**
 * GET /auth/github
 * Initiates GitHub OAuth flow by redirecting user to GitHub authorization URL.
 */
router.get(
  "/github",
  (req, res) => {
    const clientId = process.env.GITHUB_CLIENT_ID;
    if (!clientId) {
      // Fallback redirect URL if env var is not set yet
      const redirectUri = `https://github.com/login/oauth/authorize?client_id=${clientId || 'YOUR_GITHUB_CLIENT_ID'}&scope=user:email`;
      return res.redirect(redirectUri);
    }
    const redirectUri = `https://github.com/login/oauth/authorize?client_id=${clientId}&scope=user:email`;
    res.redirect(redirectUri);
  }
);

/**
 * GET /auth/github/callback
 * Handles OAuth callback code from GitHub, exchanges code for access token,
 * fetches GitHub user info, finds/creates user, and returns JWT.
 */
router.get(
  "/github/callback",
  asyncHandler(async (req, res) => {
    const { code } = req.query;

    if (!code || typeof code !== "string") {
      throw new AppError(
        "Authorization code missing from GitHub OAuth callback",
        HTTP_STATUS.BAD_REQUEST,
        ERROR_CODE.VALIDATION_ERROR
      );
    }

    const clientId = process.env.GITHUB_CLIENT_ID;
    const clientSecret = process.env.GITHUB_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      throw new AppError(
        "GitHub OAuth is not configured on the server",
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODE.INTERNAL_SERVER_ERROR
      );
    }

    // 1. Exchange authorization code for GitHub access token
    const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
      }),
    });

    const tokenData = (await tokenResponse.json()) as { access_token?: string; error?: string };

    if (!tokenData.access_token) {
      throw new AppError(
        `Failed to exchange GitHub authorization code: ${tokenData.error || 'Unknown error'}`,
        HTTP_STATUS.UNAUTHORIZED,
        ERROR_CODE.AUTH_UNAUTHORIZED
      );
    }

    // 2. Fetch user profile from GitHub API
    const userResponse = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        "User-Agent": "Expense-Approval-System",
      },
    });

    const githubUser = (await userResponse.json()) as {
      id: number;
      login: string;
      email: string | null;
      name: string | null;
    };

    let email = githubUser.email;

    // Fetch primary email if not public in profile
    if (!email) {
      const emailResponse = await fetch("https://api.github.com/user/emails", {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          "User-Agent": "Expense-Approval-System",
        },
      });
      const emails = (await emailResponse.json()) as Array<{ email: string; primary: boolean; verified: boolean }>;
      const primary = emails.find((e) => e.primary && e.verified) || emails[0];
      email = primary?.email || null;
    }

    if (!email) {
      throw new AppError(
        "Could not retrieve verified email address from GitHub account",
        HTTP_STATUS.BAD_REQUEST,
        ERROR_CODE.VALIDATION_ERROR
      );
    }

    // Redirect back to frontend with user token / parameters
    const frontendUrl = process.env.CLIENT_URL || "http://localhost:5173";
    res.redirect(`${frontendUrl}/login?github_success=true&email=${encodeURIComponent(email)}`);
  })
);

export default router;

