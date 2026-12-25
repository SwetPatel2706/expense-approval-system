// server/src/config/env.config.ts

import dotenv from "dotenv";
import path from "path";
import { z } from "zod";
import { getEnv } from "./get-env.js";

// Load .env.local, then .env. Variables that are already set always win.
dotenv.config({ path: path.resolve(process.cwd(), ".env.local"), quiet: true });
dotenv.config({ path: path.resolve(process.cwd(), ".env"), quiet: true });

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(0).max(65535).default(5001),
    DATABASE_URL: z
      .string()
      .trim()
      .regex(/^postgres(ql)?:\/\//, "DATABASE_URL must start with postgresql:// or postgres://"),
    JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
    JWT_EXPIRES_IN: z.string().default("8h"),
    /** Comma-separated list of allowed browser origins. Defaults to any origin. */
    CORS_ORIGIN: z.string().default("*"),
    /** Number of reverse proxies in front of the API (Vercel, nginx). Used to find the client IP. */
    TRUST_PROXY: z.coerce.number().int().min(0).default(1),
    LOG_LEVEL: z.enum(["trace", "debug", "info", "warn", "error", "fatal", "silent"]).default("info"),
    /** Mail server. Without one, invite links are shown to the admin and passwords can't be reset. */
    SMTP_URL: z
      .string()
      .regex(/^smtps?:\/\//, "SMTP_URL must start with smtp:// or smtps://")
      .optional(),
    /** Sender of all emails, e.g. "Nexus <no-reply@example.com>" */
    EMAIL_FROM: z.string().optional(),
    /** Address of the client, used for links in emails */
    APP_URL: z
      .url()
      .transform((url) => url.replace(/\/$/, ""))
      .optional(),
  })
  .refine((env) => !env.SMTP_URL || (env.EMAIL_FROM && env.APP_URL), {
    message: "SMTP_URL also needs EMAIL_FROM and APP_URL",
  });

export type Env = z.infer<typeof envSchema>;

export const env: Env = envSchema.parse({
  NODE_ENV: process.env["NODE_ENV"],
  PORT: process.env["PORT"] || undefined,
  DATABASE_URL: getEnv("DATABASE_URL"),
  JWT_SECRET: getEnv("JWT_SECRET"),
  JWT_EXPIRES_IN: process.env["JWT_EXPIRES_IN"] || undefined,
  CORS_ORIGIN: process.env["CORS_ORIGIN"] || undefined,
  TRUST_PROXY: process.env["TRUST_PROXY"] || undefined,
  LOG_LEVEL: process.env["LOG_LEVEL"] || undefined,
  SMTP_URL: process.env["SMTP_URL"] || undefined,
  EMAIL_FROM: process.env["EMAIL_FROM"] || undefined,
  APP_URL: process.env["APP_URL"] || undefined,
});
