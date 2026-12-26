import type { AuthRole } from "../auth.types.js";

export interface ApprovalStepConfig {
  order: number;
  role: "MANAGER" | "ADMIN";
}

/**
 * Approval chain for a new submission, based on who is submitting.
 *
 * Employees go through a manager and then an admin. Everyone else skips the
 * manager step, so an expense never waits on the person who submitted it.
 */
export function getApprovalSteps(submitterRole: AuthRole): ApprovalStepConfig[] {
  if (submitterRole !== "EMPLOYEE") {
    return [{ order: 1, role: "ADMIN" }];
  }

  return [
    { order: 1, role: "MANAGER" },
    { order: 2, role: "ADMIN" },
  ];
}
