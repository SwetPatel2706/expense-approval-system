import assert from "node:assert/strict";
import { test } from "node:test";

import { act, api, createCompany, createSubmitted, prisma, uniqueEmail } from "./helpers.js";

test("decisions and access changes are recorded with who made them", async () => {
  const { companyId, employee, manager, admin } = await createCompany();
  const { id } = await createSubmitted(employee);
  await act(id, manager, "REJECT", "No receipt");
  await api("PATCH", `/users/${employee.id}`, { as: admin, body: { role: "MANAGER" } });
  await api("PATCH", `/users/${employee.id}`, { as: admin, body: { active: false } });
  await api("POST", "/users/invites", { as: admin, body: { email: uniqueEmail(), role: "EMPLOYEE" } });

  const log = await prisma.auditLog.findMany({ where: { companyId }, orderBy: { createdAt: "asc" } });
  assert.deepEqual(
    log.map((entry) => [entry.action, entry.actorId]),
    [
      ["expense.submitted", employee.id],
      ["expense.rejected", manager.id],
      ["user.role_changed", admin.id],
      ["user.deactivated", admin.id],
      ["invite.created", admin.id],
    ]
  );
  assert.deepEqual(log[2].data, { from: "EMPLOYEE", to: "MANAGER" });
});

test("an update that changes nothing is not recorded", async () => {
  const { companyId, manager, admin } = await createCompany();
  await api("PATCH", `/users/${manager.id}`, { as: admin, body: { role: "MANAGER", active: true } });
  assert.equal(await prisma.auditLog.count({ where: { companyId } }), 0);
});

test("the database refuses an outcome that contradicts the workflow state", async () => {
  const { employee } = await createCompany();
  const { id } = await createSubmitted(employee);
  await assert.rejects(prisma.expense.update({ where: { id }, data: { status: "APPROVED" } }));
});

test("only admins can rename their company", async () => {
  const { manager, admin } = await createCompany();
  const rename = (as: typeof admin) => api("PATCH", "/company", { as, body: { name: " Acme " } });
  assert.equal((await rename(manager)).status, 403);
  assert.equal((await rename(admin)).body.name, "Acme");
  assert.equal((await api("GET", "/auth/me", { as: manager })).body.companyName, "Acme");
});
