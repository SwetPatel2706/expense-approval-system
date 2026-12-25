// server/src/schemas/list.schema.ts
import { z } from "zod";

const pageSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().max(200).optional(),
});

export const listExpensesQuery = pageSchema.extend({
  state: z.enum(["DRAFT", "IN_REVIEW", "APPROVED", "REJECTED"]).optional(),
});

export const listPendingQuery = pageSchema.extend({
  /** Matches the submitter, the category, or the exact amount */
  q: z.string().trim().max(100).optional(),
});

export const listAuditLogQuery = pageSchema;

export type PageQuery = z.infer<typeof pageSchema>;
export type ListExpensesQuery = z.infer<typeof listExpensesQuery>;
export type ListPendingQuery = z.infer<typeof listPendingQuery>;
