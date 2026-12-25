// server/src/services/auth.service.ts

import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";

import prisma from "../db.js";
import { env } from "../config/env.config.js";
import { HTTP_STATUS } from "../constants/http-status.js";
import { AppError } from "../errors/app-error.js";
import { ERROR_CODE } from "../errors/error-codes.js";
import type { AuthRole } from "../auth.types.js";
import type { AcceptInviteBody, RegisterBody } from "../schemas/auth.schema.js";
import { recordAudit } from "./audit.service.js";
import { hashInviteToken } from "./invite-token.js";

const BCRYPT_ROUNDS = 10;

// Compared against when the account doesn't exist, so that unknown emails take
// as long to reject as wrong passwords.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", BCRYPT_ROUNDS);

// Only the user id is trusted. Role and company are always read from the database.
const tokenPayloadSchema = z.object({ sub: z.string().min(1) });

export interface SafeUser {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: AuthRole;
  companyId: string;
  companyName: string;
}

const safeUserSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  companyId: true,
  company: { select: { name: true } },
} satisfies Prisma.UserSelect;

function toSafeUser({
  company,
  ...user
}: Prisma.UserGetPayload<{ select: typeof safeUserSelect }>): SafeUser {
  return { ...user, companyName: company.name };
}

/** Loads a user by id, or null if the account is missing or deactivated. */
export async function findActiveUser(id: string): Promise<SafeUser | null> {
  const user = await prisma.user.findFirst({
    where: { id, deletedAt: null },
    select: safeUserSelect,
  });
  return user && toSafeUser(user);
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
    select: { ...safeUserSelect, passwordHash: true, deletedAt: true },
  });

  const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);

  // Unknown user, deleted user, or wrong password — same response to prevent enumeration
  if (!user || user.deletedAt !== null || !passwordMatches) return null;

  const { passwordHash: _passwordHash, deletedAt: _deletedAt, ...safeUser } = user;
  return toSafeUser(safeUser);
}

/** Creates a new, empty company and its first admin. */
export async function registerCompanyAdmin(data: RegisterBody): Promise<SafeUser> {
  const passwordHash = await bcrypt.hash(data.password, BCRYPT_ROUNDS);

  try {
    const user = await prisma.user.create({
      data: {
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName || null,
        passwordHash,
        role: "ADMIN",
        company: { create: { name: data.companyName || `${data.firstName}'s company` } },
      },
      select: safeUserSelect,
    });
    return toSafeUser(user);
  } catch (err) {
    throw toEmailTakenError(err);
  }
}

/** Creates the account for an invited user. Each invite works once. */
export async function acceptInvite(data: AcceptInviteBody): Promise<SafeUser> {
  const tokenHash = hashInviteToken(data.token);
  const passwordHash = await bcrypt.hash(data.password, BCRYPT_ROUNDS);

  try {
    return await prisma.$transaction(async (tx) => {
      const claimed = await tx.userInvite.updateMany({
        where: { tokenHash, acceptedAt: null, expiresAt: { gt: new Date() } },
        data: { acceptedAt: new Date() },
      });

      // An invite is only as good as the admin behind it
      const invite =
        claimed.count === 1 &&
        (await tx.userInvite.findFirst({
          where: { tokenHash, invitedBy: { role: "ADMIN", deletedAt: null } },
        }));

      if (!invite) {
        throw new AppError(
          "This invitation is invalid or has expired",
          HTTP_STATUS.BAD_REQUEST,
          ERROR_CODE.BAD_REQUEST
        );
      }

      const user = await tx.user.create({
        data: {
          email: invite.email,
          firstName: data.firstName,
          lastName: data.lastName || null,
          passwordHash,
          role: invite.role,
          companyId: invite.companyId,
          createdBy: invite.invitedById,
        },
        select: safeUserSelect,
      });
      await recordAudit(tx, { userId: user.id, companyId: user.companyId }, {
        action: "invite.accepted",
        entityId: invite.id,
        data: { email: invite.email, role: invite.role },
      });
      return toSafeUser(user);
    });
  } catch (err) {
    throw toEmailTakenError(err);
  }
}

/** Signs a short-lived JWT access token for the given user. */
export function signToken(user: SafeUser): string {
  return jwt.sign({ sub: user.id }, env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
  });
}

/** Verifies a token's signature, expiry and contents. Throws if any is wrong. */
export function verifyToken(token: string): z.infer<typeof tokenPayloadSchema> {
  return tokenPayloadSchema.parse(jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] }));
}

function toEmailTakenError(err: unknown): unknown {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
    return new AppError(
      "An account with this email already exists",
      HTTP_STATUS.CONFLICT,
      ERROR_CODE.RESOURCE_CONFLICT
    );
  }
  return err;
}
