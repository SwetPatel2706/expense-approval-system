// server/src/config/env.config.ts

import { z } from "zod";
import { getEnv } from "./get-env.js";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]),
  PORT: z.string().transform(Number),
  DATABASE_URL: z.string(),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  JWT_EXPIRES_IN: z.string().default("8h"),
});

export const env = envSchema.parse({
  NODE_ENV: getEnv("NODE_ENV"),
  PORT: getEnv("PORT"),
  DATABASE_URL: getEnv("DATABASE_URL"),
  JWT_SECRET: getEnv("JWT_SECRET"),
  JWT_EXPIRES_IN: process.env["JWT_EXPIRES_IN"], // optional, Zod defaults to "8h"
});
