import type { AuthRole } from "../auth.types.js";

export interface ApprovalStepConfig {
  order: number;
  role: "MANAGER" | "ADMIN";
}

/**
 * Approval chain for a new submission, based on who is submitting.
 *
 * Employees go through a manager and then an admin. A manager's own expense
 * skips the manager step, so it never waits on the person who submitted it.
 */
export function getApprovalSteps(submitterRole: AuthRole): ApprovalStepConfig[] {
  if (submitterRole === "MANAGER") {
    return [{ order: 1, role: "ADMIN" }];
  }

  return [
    { order: 1, role: "MANAGER" },
    { order: 2, role: "ADMIN" },
  ];
}
