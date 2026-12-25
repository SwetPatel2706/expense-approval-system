import prisma from "../db.js";
import type { AuthContext } from "../auth.types.js";
import type { PageQuery } from "../schemas/list.schema.js";
import { personSelect } from "./expense-read.service.js";
import { decodeCursor, toPage } from "./pagination.js";

/** The company's audit log, newest first. */
export async function listAuditLog({ limit, cursor }: PageQuery, auth: AuthContext) {
  const after = cursor ? decodeCursor(cursor) : null;

  const rows = await prisma.auditLog.findMany({
    where: {
      companyId: auth.companyId,
      ...(after && {
        OR: [{ createdAt: { lt: after.date } }, { createdAt: after.date, id: { lt: after.id } }],
      }),
    },
    include: { actor: { select: personSelect } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
  });

  return toPage(rows, limit, (row) => row.createdAt);
}
