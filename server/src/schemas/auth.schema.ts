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
  /** Only needed when the server sends no email. Otherwise it is chosen through the emailed link. */
  password: newPasswordSchema.optional(),
});

const secretTokenSchema = z.string().min(1).max(200);

export const completeRegistrationSchema = z.object({
  token: secretTokenSchema,
  password: newPasswordSchema,
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z.object({
  token: secretTokenSchema,
  password: newPasswordSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: newPasswordSchema,
});

export const acceptInviteSchema = z.object({
  token: secretTokenSchema,
  firstName: nameSchema,
  lastName: z.string().trim().max(100).optional(),
  password: newPasswordSchema,
});

export type RegisterBody = z.infer<typeof registerSchema>;
export type CompleteRegistrationBody = z.infer<typeof completeRegistrationSchema>;
export type ResetPasswordBody = z.infer<typeof resetPasswordSchema>;
export type ChangePasswordBody = z.infer<typeof changePasswordSchema>;
export type AcceptInviteBody = z.infer<typeof acceptInviteSchema>;
