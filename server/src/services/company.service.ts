// server/src/services/company.service.ts

import prisma from "../db.js";
import type { AuthContext } from "../auth.types.js";
import type { UpdateCompanyBody } from "../schemas/company.schema.js";
import { recordAudit } from "./audit.service.js";

export async function renameCompany({ name }: UpdateCompanyBody, auth: AuthContext) {
  return prisma.$transaction(async (tx) => {
    const company = await tx.company.update({
      where: { id: auth.companyId },
      data: { name },
      select: { id: true, name: true },
    });
    await recordAudit(tx, auth, {
      action: "company.renamed",
      entityId: auth.companyId,
      data: { name },
    });
    return company;
  });
}
