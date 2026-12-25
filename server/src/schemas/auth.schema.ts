// server/src/schemas/auth.schema.ts
import { z } from "zod";
import { companyNameSchema } from "./company.schema.js";

export const emailSchema = z.string().trim().toLowerCase().email("Invalid email address").max(254);

// bcrypt ignores everything after 72 bytes, so longer passwords are rejected.
const newPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .refine((value) => Buffer.byteLength(value) <= 72, "Password is too long");

const nameSchema = z.string().trim().min(1, "Name is required").max(100);

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

export const registerSchema = z.object({
  companyName: companyNameSchema.optional(),
  firstName: nameSchema,
  lastName: z.string().trim().max(100).optional(),
  email: emailSchema,
  password: newPasswordSchema,
});

export const acceptInviteSchema = z.object({
  token: z.string().min(1).max(200),
  firstName: nameSchema,
  lastName: z.string().trim().max(100).optional(),
  password: newPasswordSchema,
});

export type LoginBody = z.infer<typeof loginSchema>;
export type RegisterBody = z.infer<typeof registerSchema>;
export type AcceptInviteBody = z.infer<typeof acceptInviteSchema>;
