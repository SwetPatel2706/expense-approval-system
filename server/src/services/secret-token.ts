// server/src/services/secret-token.ts
//
// Tokens for links that are sent to people: invitations, registrations and
// password resets. Only the hash is stored.

import { createHash, randomBytes } from "node:crypto";

import { HTTP_STATUS } from "../constants/http-status.js";
import { AppError } from "../errors/app-error.js";
import { ERROR_CODE } from "../errors/error-codes.js";

export function createSecretToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Tokens are high-entropy random values, so a plain SHA-256 is sufficient. */
export function hashSecretToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function invalidLinkError(link: string): AppError {
  return new AppError(
    `This ${link} is invalid or has expired`,
    HTTP_STATUS.BAD_REQUEST,
    ERROR_CODE.BAD_REQUEST
  );
}
