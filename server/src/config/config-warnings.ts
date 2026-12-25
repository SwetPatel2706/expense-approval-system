// server/src/config/config-warnings.ts

import type { Env } from "./env.config.js";

const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]", "db"];

/** Settings that are valid but probably a mistake. Printed when the server starts. */
export function getConfigWarnings(
  env: Pick<Env, "NODE_ENV" | "DATABASE_URL" | "JWT_SECRET" | "SMTP_URL">
): string[] {
  const warnings: string[] = [];
  const { hostname } = new URL(env.DATABASE_URL);

  if (env.NODE_ENV === "development" && !LOCAL_HOSTS.includes(hostname)) {
    warnings.push(
      `Development server is using the remote database at ${hostname}. Make sure it is not production.`
    );
  }

  if (/secret|change|example|password|your|dev/i.test(env.JWT_SECRET)) {
    warnings.push(
      "JWT_SECRET looks hand-written. Anyone who guesses it can sign in as any user. " +
        "Generate one with: openssl rand -base64 48"
    );
  }

  if (env.NODE_ENV === "production" && !env.SMTP_URL) {
    warnings.push(
      "SMTP_URL is not set. Email addresses are not verified and forgotten passwords can't be reset."
    );
  }

  return warnings;
}
