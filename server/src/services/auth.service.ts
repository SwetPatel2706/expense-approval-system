// server/src/services/auth.service.ts

import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import prisma from "../db.js";
import { env } from "../config/env.config.js";
import type { AuthRole } from "../auth.types.js";

export interface TokenPayload {
  sub: string;       // userId
  email: string;
  companyId: string;
  role: AuthRole;
}

export interface SafeUser {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: AuthRole;
  companyId: string;
}

/**
 * Verifies email + password against the database.
 * Returns the user record (without passwordHash) or null on mismatch.
 */
export async function validateCredentials(
  email: string,
  password: string
): Promise<SafeUser | null> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      role: true,
      companyId: true,
      passwordHash: true,
      deletedAt: true,
    },
  });

  // Unknown user, deleted user, or wrong password — same response to prevent enumeration
  if (!user || user.deletedAt !== null) return null;

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) return null;

  // Return safe user without passwordHash
  const { passwordHash: _omit, deletedAt: _omit2, ...safeUser } = user;
  return safeUser as SafeUser;
}

/**
 * Signs a short-lived JWT access token for the given user.
 */
export function signToken(user: SafeUser): string {
  const payload: TokenPayload = {
    sub: user.id,
    email: user.email,
    companyId: user.companyId,
    role: user.role as AuthRole,
  };

  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
  });
}
