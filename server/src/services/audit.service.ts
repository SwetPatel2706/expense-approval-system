// server/src/services/audit.service.ts

import type { Prisma } from "@prisma/client";

import type { AuthContext } from "../auth.types.js";

export type AuditAction =
  | "company.renamed"
  | "expense.submitted"
  | "expense.withdrawn"
  | "expense.approved"
  | "expense.rejected"
  | "expense.manager_step_skipped"
  | "invite.created"
  | "invite.cancelled"
  | "invite.accepted"
  | "user.password_changed"
  | "user.password_reset"
  | "user.role_changed"
  | "user.deactivated"
  | "user.reactivated";

export interface AuditEntry {
  action: AuditAction;
  entityId: string;
  data?: Prisma.InputJsonObject;
}

/**
 * Records changes. Pass the transaction that makes the change, so that neither
 * can be saved without the other.
 */
export async function recordAudit(
  tx: Prisma.TransactionClient,
  actor: Pick<AuthContext, "userId" | "companyId">,
  ...entries: AuditEntry[]
): Promise<void> {
  await tx.auditLog.createMany({
    data: entries.map((entry) => ({
      ...entry,
      entityType: entry.action.split(".")[0],
      companyId: actor.companyId,
      actorId: actor.userId,
    })),
  });
}
