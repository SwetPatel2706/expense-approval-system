// server/src/services/auth.service.ts

import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";

import prisma from "../db.js";
import { logger } from "../logger.js";
import { HTTP_STATUS } from "../constants/http-status.js";
import { AppError } from "../errors/app-error.js";
import { ERROR_CODE } from "../errors/error-codes.js";
import type {
  AcceptInviteBody,
  CompleteRegistrationBody,
  RegisterBody,
} from "../schemas/auth.schema.js";
import { recordAudit } from "./audit.service.js";
import { isEmailEnabled, sendEmail } from "./email.service.js";
import { hashPassword } from "./password.service.js";
import { createSecretToken, hashSecretToken, invalidLinkError } from "./secret-token.js";
import { createSession, sessionUserSelect, type Session } from "./session.service.js";

const REGISTRATION_TTL_MS = 24 * 60 * 60 * 1000;

// Compared against when the account doesn't exist, so that unknown emails take
// as long to reject as wrong passwords.
const dummyHash = hashPassword("not-a-real-password");

/** Checks email and password. Returns null on any mismatch. */
export async function login(email: string, password: string): Promise<Session | null> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { ...sessionUserSelect, passwordHash: true, deletedAt: true },
  });

  const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? (await dummyHash));

  // Unknown user, deleted user, or wrong password — same response to prevent enumeration
  if (!user || user.deletedAt !== null || !passwordMatches) return null;

  return createSession(user);
}

/**
 * Signs up a new company with its first admin.
 *
 * With email delivery, the account is only created once the person has opened
 * the link sent to them and chosen a password there (`completeRegistration`).
 * Returns null in that case. Otherwise the account is created right away.
 */
export async function register(data: RegisterBody): Promise<Session | null> {
  if (isEmailEnabled) {
    // Not awaited, so that the response is the same, and equally fast, whether
    // or not the address already has an account.
    startRegistration(data).catch((err: unknown) =>
      logger.error({ err }, "Could not send a registration email")
    );
    return null;
  }

  if (!data.password) {
    throw new AppError(
      "Password is required",
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODE.VALIDATION_ERROR
    );
  }
  return createCompanyAdmin(prisma, data, await hashPassword(data.password));
}

async function startRegistration(data: RegisterBody): Promise<void> {
  const existing = await prisma.user.findUnique({
    where: { email: data.email },
    select: { id: true },
  });
  if (existing) {
    return sendEmail({
      to: data.email,
      subject: "You already have a Nexus account",
      text: "Someone, probably you, tried to sign up with this email address. You already have an account and can sign in here:",
      link: { path: "/login" },
    });
  }

  const token = createSecretToken();
  await prisma.pendingRegistration.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await prisma.pendingRegistration.create({
    data: {
      email: data.email,
      firstName: data.firstName,
      lastName: data.lastName || null,
      companyName: getCompanyName(data),
      tokenHash: hashSecretToken(token),
      expiresAt: new Date(Date.now() + REGISTRATION_TTL_MS),
    },
  });
  await sendEmail({
    to: data.email,
    subject: "Finish setting up your Nexus account",
    text: "Confirm your email address and choose a password to finish setting up your company:",
    link: { path: "/complete-registration", token },
    expires: "24 hours",
  });
}

/** Creates the account for a confirmed email address. */
export async function completeRegistration({
  token,
  password,
}: CompleteRegistrationBody): Promise<Session> {
  const passwordHash = await hashPassword(password);

  return prisma.$transaction(async (tx) => {
    const pending = await tx.pendingRegistration.findFirst({
      where: { tokenHash: hashSecretToken(token), expiresAt: { gt: new Date() } },
    });
    if (!pending) throw invalidLinkError("registration link");

    const session = await createCompanyAdmin(tx, pending, passwordHash);
    await tx.pendingRegistration.deleteMany({ where: { email: pending.email } });
    return session;
  });
}

async function createCompanyAdmin(
  db: Prisma.TransactionClient,
  data: Omit<RegisterBody, "password" | "lastName"> & { lastName?: string | null },
  passwordHash: string
): Promise<Session> {
  try {
    const user = await db.user.create({
      data: {
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName || null,
        passwordHash,
        role: "ADMIN",
        company: { create: { name: getCompanyName(data) } },
      },
      select: sessionUserSelect,
    });
    return createSession(user);
  } catch (err) {
    throw toEmailTakenError(err);
  }
}

/** Creates the account for an invited user. Each invite works once. */
export async function acceptInvite(data: AcceptInviteBody): Promise<Session> {
  const tokenHash = hashSecretToken(data.token);
  const passwordHash = await hashPassword(data.password);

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
      if (!invite) throw invalidLinkError("invitation");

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
        select: sessionUserSelect,
      });
      await recordAudit(tx, { userId: user.id, companyId: user.companyId }, {
        action: "invite.accepted",
        entityId: invite.id,
        data: { email: invite.email, role: invite.role },
      });
      return createSession(user);
    });
  } catch (err) {
    throw toEmailTakenError(err);
  }
}

function getCompanyName(data: { companyName?: string; firstName: string }): string {
  return data.companyName || `${data.firstName}'s company`;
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
