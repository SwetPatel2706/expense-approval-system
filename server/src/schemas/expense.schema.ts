// server/src/schemas/expense.schema.ts
import { z } from "zod";

export const createExpenseSchema = z.object({
  amount: z
    .number()
    .positive("Amount must be greater than 0")
    .max(999_999_999.99, "Amount is too large")
    .multipleOf(0.01, "Amount can have at most 2 decimal places"),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Currency must be a 3-letter ISO code"),
  category: z.string().trim().min(1, "Category is required").max(50),
});

// Status is deliberately not editable: it only changes through the approval flow.
export const updateExpenseSchema = createExpenseSchema
  .partial()
  .refine((body) => Object.keys(body).length > 0, "Nothing to update");

export type CreateExpenseBody = z.infer<typeof createExpenseSchema>;
export type UpdateExpenseBody = z.infer<typeof updateExpenseSchema>;
