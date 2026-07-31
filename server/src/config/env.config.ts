// server/src/config/env.config.ts

import dotenv from "dotenv";
import path from "path";
import { z } from "zod";
import { getEnv } from "./get-env.js";

// Load .env.local or .env if present
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]),
  PORT: z.string().transform(Number),
  DATABASE_URL: z.string(),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  JWT_EXPIRES_IN: z.string().default("8h"),
  GITHUB_CLIENT_ID: z.string().optional(),
  GITHUB_CLIENT_SECRET: z.string().optional(),
  GITHUB_CALLBACK_URL: z.string().optional(),
});

export const env = envSchema.parse({
  NODE_ENV: getEnv("NODE_ENV"),
  PORT: getEnv("PORT"),
  DATABASE_URL: getEnv("DATABASE_URL"),
  JWT_SECRET: getEnv("JWT_SECRET"),
  JWT_EXPIRES_IN: process.env["JWT_EXPIRES_IN"], // optional, Zod defaults to "8h"
  GITHUB_CLIENT_ID: process.env["GITHUB_CLIENT_ID"],
  GITHUB_CLIENT_SECRET: process.env["GITHUB_CLIENT_SECRET"],
  GITHUB_CALLBACK_URL: process.env["GITHUB_CALLBACK_URL"],
});
