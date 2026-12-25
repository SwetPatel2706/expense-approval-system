// server/src/services/session.service.ts

import type { Prisma } from "@prisma/client";
import jwt from "jsonwebtoken";
import { z } from "zod";

import prisma from "../db.js";
import { env } from "../config/env.config.js";
import type { AuthRole } from "../auth.types.js";

// Only the user id and session version are trusted. Role and company are always
// read from the database. Tokens from before session versions count as version 0.
const tokenPayloadSchema = z.object({
  sub: z.string().min(1),
  ver: z.number().int().default(0),
});

export type TokenPayload = z.infer<typeof tokenPayloadSchema>;

export interface SafeUser {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: AuthRole;
  companyId: string;
  companyName: string;
}

/** What a client needs to act as a user. */
export interface Session {
  token: string;
  user: SafeUser;
}

export const sessionUserSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  companyId: true,
  sessionVersion: true,
  company: { select: { name: true } },
} satisfies Prisma.UserSelect;

type SessionUser = Prisma.UserGetPayload<{ select: typeof sessionUserSelect }>;

function toSafeUser(user: SessionUser): SafeUser {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    companyId: user.companyId,
    companyName: user.company.name,
  };
}

export function createSession(user: SessionUser): Session {
  return { token: signToken(user), user: toSafeUser(user) };
}

/** Signs a short-lived JWT access token for the given user. */
export function signToken(user: Pick<SessionUser, "id" | "sessionVersion">): string {
  return jwt.sign({ sub: user.id, ver: user.sessionVersion }, env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
  });
}

/** Verifies a token's signature, expiry and contents. Throws if any is wrong. */
export function verifyToken(token: string): TokenPayload {
  return tokenPayloadSchema.parse(jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] }));
}

/** The user a token belongs to, or null if they were deactivated or signed out everywhere. */
export async function findSessionUser({ sub, ver }: TokenPayload): Promise<SafeUser | null> {
  const user = await prisma.user.findFirst({
    where: { id: sub, sessionVersion: ver, deletedAt: null },
    select: sessionUserSelect,
  });
  return user && toSafeUser(user);
}
