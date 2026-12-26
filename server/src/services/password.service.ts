// server/src/services/password.service.ts

import bcrypt from "bcryptjs";

import prisma from "../db.js";
import type { AuthContext } from "../auth.types.js";
import { HTTP_STATUS } from "../constants/http-status.js";
import { AppError } from "../errors/app-error.js";
import { ERROR_CODE } from "../errors/error-codes.js";
import type { ChangePasswordBody, ResetPasswordBody } from "../schemas/auth.schema.js";
import { recordAudit } from "./audit.service.js";
import { runInBackground } from "./background.js";
import { isEmailEnabled, sendEmail } from "./email.service.js";
import { createSecretToken, hashSecretToken, invalidLinkError } from "./secret-token.js";
import { createSession, sessionUserSelect, type Session } from "./session.service.js";

const BCRYPT_ROUNDS = 10;
const RESET_TTL_MS = 60 * 60 * 1000;

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

/**
 * Emails a reset link if the address has an account. Returns before that is
 * known, so that neither the response nor its timing reveals who has one.
 *
 * There is deliberately no way for an admin to reset a colleague's password:
 * they could then sign in as a manager and approve an expense on their own.
 */
export function requestPasswordReset(email: string): void {
  if (!isEmailEnabled) {
    throw new AppError(
      "Password reset is not available because email is not set up on this server",
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      ERROR_CODE.EMAIL_NOT_CONFIGURED
    );
  }
  runInBackground(sendResetLink(email), "Could not send a password reset email");
}

async function sendResetLink(email: string): Promise<void> {
  const user = await prisma.user.findFirst({
    where: { email, deletedAt: null },
    select: { id: true },
  });
  if (!user) return;

  const token = createSecretToken();
  await prisma.passwordReset.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await prisma.passwordReset.create({
    data: {
      userId: user.id,
      tokenHash: hashSecretToken(token),
      expiresAt: new Date(Date.now() + RESET_TTL_MS),
    },
  });
  await sendEmail({
    to: email,
    subject: "Reset your Nexus password",
    text: "Choose a new password for your Nexus account:",
    link: { path: "/reset-password", token },
    expires: "1 hour",
  });
}

/** Sets a new password through a reset link and signs the user out everywhere. */
export async function resetPassword({ token, password }: ResetPasswordBody): Promise<void> {
  const passwordHash = await hashPassword(password);

  await prisma.$transaction(async (tx) => {
    const tokenHash = hashSecretToken(token);
    const reset = await tx.passwordReset.findFirst({
      where: { tokenHash, expiresAt: { gt: new Date() }, user: { deletedAt: null } },
      include: { user: { select: { companyId: true } } },
    });
    if (!reset) throw invalidLinkError("reset link");

    // Updating the user first locks them, so that two resets, or a reset and a
    // password change, happen one after the other.
    const { userId } = reset;
    await tx.user.update({
      where: { id: userId },
      data: { passwordHash, sessionVersion: { increment: 1 }, updatedBy: userId },
    });
    const { count } = await tx.passwordReset.deleteMany({ where: { tokenHash } });
    if (count === 0) throw invalidLinkError("reset link");
    await tx.passwordReset.deleteMany({ where: { userId } });
    await recordAudit(
      tx,
      { userId, companyId: reset.user.companyId },
      { action: "user.password_reset", entityId: userId }
    );
  });
}

/** Changes the user's own password. Other sessions end; the caller gets a new one. */
export async function changePassword(
  { currentPassword, newPassword }: ChangePasswordBody,
  auth: AuthContext
): Promise<Session> {
  const { passwordHash: currentHash, sessionVersion } = await prisma.user.findUniqueOrThrow({
    where: { id: auth.userId },
    select: { passwordHash: true, sessionVersion: true },
  });
  if (!(await bcrypt.compare(currentPassword, currentHash))) {
    throw new AppError(
      "Your current password is incorrect",
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODE.BAD_REQUEST
    );
  }

  const passwordHash = await hashPassword(newPassword);
  return prisma.$transaction(async (tx) => {
    // Not if the password was reset since the check above, because the reset
    // was meant to lock out whoever knows the old password.
    const { count } = await tx.user.updateMany({
      where: { id: auth.userId, sessionVersion },
      data: { passwordHash, sessionVersion: { increment: 1 }, updatedBy: auth.userId },
    });
    if (count === 0) {
      throw new AppError(
        "Your session has ended. Please sign in again.",
        HTTP_STATUS.UNAUTHORIZED,
        ERROR_CODE.AUTH_INVALID_TOKEN
      );
    }
    const user = await tx.user.findUniqueOrThrow({
      where: { id: auth.userId },
      select: sessionUserSelect,
    });
    await tx.passwordReset.deleteMany({ where: { userId: auth.userId } });
    await recordAudit(tx, auth, { action: "user.password_changed", entityId: auth.userId });
    return createSession(user);
  });
}
