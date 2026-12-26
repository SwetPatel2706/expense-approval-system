// server/src/schemas/company.schema.ts
import { z } from "zod";

export const companyNameSchema = z.string().trim().min(1, "Company name is required").max(100);

export const updateCompanySchema = z.object({ name: companyNameSchema });

export type UpdateCompanyBody = z.infer<typeof updateCompanySchema>;
