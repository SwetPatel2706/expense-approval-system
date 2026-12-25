// server/src/services/user.service.ts

import type { Prisma } from "@prisma/client";

import prisma from "../db.js";
import { logger } from "../logger.js";
import type { AuthContext } from "../auth.types.js";
import { HTTP_STATUS } from "../constants/http-status.js";
import { AppError } from "../errors/app-error.js";
import { ERROR_CODE } from "../errors/error-codes.js";
import type { CreateInviteBody, UpdateUserBody } from "../schemas/user.schema.js";
import { lockActiveAdmins, skipUnstaffedManagerSteps } from "./approval-staffing.service.js";
import { recordAudit, type AuditEntry } from "./audit.service.js";
import { isEmailEnabled, sendEmail } from "./email.service.js";
import { createSecretToken, hashSecretToken } from "./secret-token.js";

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const directoryUserSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  createdAt: true,
  deletedAt: true,
} satisfies Prisma.UserSelect;

// tokenHash is never returned to clients.
const inviteSelect = {
  id: true,
  email: true,
  role: true,
  expiresAt: true,
  createdAt: true,
} satisfies Prisma.UserInviteSelect;

/** Everyone in the admin's company, including deactivated accounts. */
export async function listUsers(auth: AuthContext) {
  const users = await prisma.user.findMany({
    where: { companyId: auth.companyId },
    select: directoryUserSelect,
    orderBy: { createdAt: "asc" },
  });

  return users.map(toDirectoryUser);
}

/** Changes a colleague's role and/or activates or deactivates their account. */
export async function updateUser(id: string, data: UpdateUserBody, auth: AuthContext) {
  if (id === auth.userId) {
    throw new AppError(
      "You cannot change your own role or status",
      HTTP_STATUS.FORBIDDEN,
      ERROR_CODE.AUTH_FORBIDDEN
    );
  }

  return prisma.$transaction(async (tx) => {
    // The caller is still an admin and can't change themselves, so the company
    // always keeps at least one admin, even if two admins demote each other.
    const adminIds = await lockActiveAdmins(tx, auth.companyId, { shared: false });
    if (!adminIds.includes(auth.userId)) {
      throw new AppError(
        "You are no longer an administrator",
        HTTP_STATUS.FORBIDDEN,
        ERROR_CODE.AUTH_FORBIDDEN
      );
    }

    const before = await tx.user.findFirst({
      where: { id, companyId: auth.companyId },
      select: directoryUserSelect,
    });
    if (!before) {
      throw new AppError("User not found", HTTP_STATUS.NOT_FOUND, ERROR_CODE.RESOURCE_NOT_FOUND);
    }

    const user = await tx.user.update({
      where: { id },
      select: directoryUserSelect,
      data: {
        ...(data.role && { role: data.role }),
        ...(data.active !== undefined && {
          deletedAt: data.active ? null : new Date(),
          deletedBy: data.active ? null : auth.userId,
          // Reactivating the account must not bring old sessions back
          ...(!data.active && { sessionVersion: { increment: 1 } }),
        }),
        updatedBy: auth.userId,
      },
    });

    const changes: AuditEntry[] = [];
    if (user.role !== before.role) {
      changes.push({
        action: "user.role_changed",
        entityId: id,
        data: { from: before.role, to: user.role },
      });
    }
    if (!user.deletedAt !== !before.deletedAt) {
      changes.push({ action: user.deletedAt ? "user.deactivated" : "user.reactivated", entityId: id });
    }
    await recordAudit(tx, auth, ...changes);

    // Someone who is no longer an admin must not be able to return through a
    // link they created earlier. acceptInvite checks this as well.
    if (user.role !== "ADMIN" || user.deletedAt) {
      await tx.userInvite.deleteMany({ where: { invitedById: id, acceptedAt: null } });
    }
    await skipUnstaffedManagerSteps(tx, auth);

    return toDirectoryUser(user);
  });
}

/** Invites that have not been accepted yet, including expired ones. */
export async function listInvites(auth: AuthContext) {
  return prisma.userInvite.findMany({
    where: { companyId: auth.companyId, acceptedAt: null },
    select: inviteSelect,
    orderBy: { createdAt: "desc" },
  });
}

/**
 * Invites someone to the admin's company. Inviting the same address again
 * replaces the earlier invite, which invalidates its link.
 *
 * The link goes to the invited address, which also proves that the address is
 * theirs. Without email delivery the token is returned once instead, so that
 * the admin can share the link.
 */
export async function createInvite(data: CreateInviteBody, auth: AuthContext) {
  const existingUser = await prisma.user.findUnique({
    where: { email: data.email },
    select: { id: true },
  });

  if (existingUser) {
    throw new AppError(
      "An account with this email already exists",
      HTTP_STATUS.CONFLICT,
      ERROR_CODE.RESOURCE_CONFLICT
    );
  }

  const token = createSecretToken();
  const details = {
    role: data.role,
    tokenHash: hashSecretToken(token),
    expiresAt: new Date(Date.now() + INVITE_TTL_MS),
    invitedById: auth.userId,
  };

  const { company, ...invite } = await prisma.$transaction(async (tx) => {
    const saved = await tx.userInvite.upsert({
      where: { companyId_email: { companyId: auth.companyId, email: data.email } },
      create: { ...details, email: data.email, companyId: auth.companyId },
      update: { ...details, acceptedAt: null },
      select: { ...inviteSelect, company: { select: { name: true } } },
    });
    await recordAudit(tx, auth, {
      action: "invite.created",
      entityId: saved.id,
      data: { email: data.email, role: data.role },
    });
    return saved;
  });

  if (!isEmailEnabled) return { invite, token };

  try {
    await sendEmail({
      to: invite.email,
      subject: `Join ${company.name} on Nexus`,
      text: `You have been invited to join ${company.name} on Nexus, where your team submits and approves expenses.`,
      link: { path: "/accept-invite", token },
      expires: "7 days",
    });
  } catch (err) {
    logger.error({ err, inviteId: invite.id }, "Could not send an invitation email");
    throw new AppError(
      "The invitation was saved, but the email could not be sent. Try sending it again.",
      HTTP_STATUS.BAD_GATEWAY,
      ERROR_CODE.EMAIL_NOT_SENT
    );
  }
  return { invite };
}

export async function cancelInvite(id: string, auth: AuthContext): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const result = await tx.userInvite.deleteMany({
      where: { id, companyId: auth.companyId, acceptedAt: null },
    });

    if (result.count === 0) {
      throw new AppError(
        "Invitation not found",
        HTTP_STATUS.NOT_FOUND,
        ERROR_CODE.RESOURCE_NOT_FOUND
      );
    }
    await recordAudit(tx, auth, { action: "invite.cancelled", entityId: id });
  });
}

function toDirectoryUser({
  deletedAt,
  ...user
}: Prisma.UserGetPayload<{ select: typeof directoryUserSelect }>) {
  return { ...user, active: deletedAt === null };
}
