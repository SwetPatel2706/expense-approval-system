// server/src/schemas/user.schema.ts
import { z } from "zod";
import { emailSchema } from "./auth.schema.js";

const roleSchema = z.enum(["EMPLOYEE", "MANAGER", "ADMIN"]);

export const createInviteSchema = z.object({
  email: emailSchema,
  role: roleSchema,
});

export const updateUserSchema = z
  .object({
    role: roleSchema.optional(),
    active: z.boolean().optional(),
  })
  .refine((body) => body.role !== undefined || body.active !== undefined, "Nothing to update");

export type CreateInviteBody = z.infer<typeof createInviteSchema>;
export type UpdateUserBody = z.infer<typeof updateUserSchema>;
