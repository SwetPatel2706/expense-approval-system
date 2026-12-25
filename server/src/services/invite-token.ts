// server/src/services/invite-token.ts

import { createHash, randomBytes } from "node:crypto";

export function createInviteToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Tokens are high-entropy random values, so a plain SHA-256 is sufficient. */
export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
