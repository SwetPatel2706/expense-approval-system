// Regression tests for ways around the approval and access rules.
import assert from "node:assert/strict";
import { test } from "node:test";
import jwt from "jsonwebtoken";

import { act, api, createCompany, createDraft, getActiveStepId, newCompanyId, createSubmitted, createUser, pendingIds, prisma, PASSWORD, uniqueEmail } from "./helpers.js";

const setUser = (id: string, as: { token: string }, body: unknown) =>
  api("PATCH", `/users/${id}`, { as, body });

test("nobody can make both decisions on an expense, even after a promotion", async () => {
  const { employee, manager, admin } = await createCompany();
  const { id } = await createSubmitted(employee);
  assert.equal((await act(id, manager, "APPROVE")).status, 200);
  await setUser(manager.id, admin, { role: "ADMIN" });

  assert.deepEqual(await pendingIds(manager), []);
  assert.equal((await act(id, manager, "APPROVE")).status, 403);
  assert.deepEqual(await pendingIds(admin), [id]);
  assert.equal((await act(id, admin, "APPROVE")).body.approvalState, "APPROVED");
});

test("invites stop working when the admin who sent them is demoted or deactivated", async () => {
  for (const change of [{ active: false }, { role: "EMPLOYEE" }]) {
    const { companyId, admin } = await createCompany();
    const other = await createUser("ADMIN", companyId);
    const { body } = await api("POST", "/users/invites", {
      as: other,
      body: { email: uniqueEmail(), role: "ADMIN" },
    });
    await setUser(other.id, admin, change);

    const accept = () =>
      api("POST", "/auth/accept-invite", {
        body: { token: body.token, firstName: "Back", password: PASSWORD },
      });
    assert.equal((await accept()).status, 400);
    // Being reinstated later does not revive the old link
    await setUser(other.id, admin, { active: true, role: "ADMIN" });
    assert.equal((await accept()).status, 400);
  }
});

test("an invite is refused if its sender lost admin rights by any other route", async () => {
  const { admin } = await createCompany();
  const { body } = await api("POST", "/users/invites", {
    as: admin,
    body: { email: uniqueEmail(), role: "ADMIN" },
  });
  await prisma.user.update({ where: { id: admin.id }, data: { deletedAt: new Date() } });
  const res = await api("POST", "/auth/accept-invite", {
    body: { token: body.token, firstName: "Back", password: PASSWORD },
  });
  assert.equal(res.status, 400);
});

test("two admins who demote each other at once leave one admin", async () => {
  for (let i = 0; i < 10; i++) {
    const companyId = await newCompanyId();
    const [a, b] = await Promise.all([createUser("ADMIN", companyId), createUser("ADMIN", companyId)]);
    const results = await Promise.all([
      setUser(b.id, a, { role: "EMPLOYEE" }),
      setUser(a.id, b, { role: "EMPLOYEE" }),
    ]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 403]);
    assert.equal(await prisma.user.count({ where: { companyId, role: "ADMIN" } }), 1);
  }
});

test("without a manager, expenses go straight to an admin", async () => {
  const companyId = await newCompanyId();
  const [employee, admin] = await Promise.all([
    createUser("EMPLOYEE", companyId),
    createUser("ADMIN", companyId),
  ]);
  const { id } = await createSubmitted(employee);

  const { body } = await api("GET", `/expenses/${id}`, { as: employee });
  assert.deepEqual(body.approvalSteps.map((s: { status: string }) => s.status), ["SKIPPED", "PENDING"]);
  assert.deepEqual(await pendingIds(admin), [id]);
  assert.equal((await act(id, admin, "APPROVE")).body.approvalState, "APPROVED");
});

test("expenses move on when the last manager who could approve them leaves", async () => {
  const { companyId, employee, manager, admin } = await createCompany();
  const { id } = await createSubmitted(employee);
  const second = await createUser("MANAGER", companyId);

  await setUser(second.id, admin, { active: false });
  assert.deepEqual(await pendingIds(admin), [], "one manager is still there");
  await setUser(manager.id, admin, { active: false });
  assert.deepEqual(await pendingIds(admin), [id]);

  // The only manager left is the person who submitted it
  const other = await createCompany();
  const own = await createSubmitted(other.employee);
  await setUser(other.employee.id, other.admin, { role: "MANAGER" });
  await setUser(other.manager.id, other.admin, { role: "EMPLOYEE" });
  assert.deepEqual(await pendingIds(other.admin), [own.id]);
});

test("an expense that nobody else could approve is not accepted", async () => {
  const { companyId, employee, admin } = await createCompany();
  const { id } = await createDraft(employee);
  await setUser(employee.id, admin, { role: "ADMIN" });
  await prisma.user.updateMany({
    where: { companyId, id: { not: employee.id } },
    data: { deletedAt: new Date() },
  });

  assert.equal((await api("POST", `/expenses/${id}/submit`, { as: employee })).status, 409);
  await createUser("ADMIN", companyId);
  assert.equal((await api("POST", `/expenses/${id}/submit`, { as: employee })).status, 200);
});

test("a withdrawn expense can be corrected, and then needs every approval again", async () => {
  const { employee, manager, admin } = await createCompany();
  const { id } = await createSubmitted(employee);
  const path = `/expenses/${id}`;
  await act(id, manager, "APPROVE", "Fine");

  assert.equal((await api("POST", `${path}/withdraw`, { as: manager })).status, 404);
  const withdrawn = await api("POST", `${path}/withdraw`, { as: employee });
  assert.equal(withdrawn.body.approvalState, "DRAFT");
  assert.deepEqual(await pendingIds(admin), []);
  assert.equal((await api("GET", path, { as: manager })).status, 404, "drafts are private");
  assert.equal((await act(id, admin, "APPROVE")).status, 409);

  assert.equal((await api("PATCH", path, { as: employee, body: { amount: 80 } })).status, 200);
  assert.equal((await api("POST", `${path}/submit`, { as: employee })).status, 200);
  assert.deepEqual(await pendingIds(manager), [id]);
  await act(id, manager, "APPROVE");
  assert.equal((await act(id, admin, "APPROVE")).body.approvalState, "APPROVED");
  assert.equal((await api("POST", `${path}/withdraw`, { as: employee })).status, 409);

  const steps = (await api("GET", path, { as: employee })).body.approvalSteps;
  assert.deepEqual(steps.map((s: { round: number }) => s.round), [1, 1, 2, 2]);
  assert.equal(steps[0].actions[0].comment, "Fine", "earlier decisions stay on record");
});

test("an approver can't approve a version they have not seen", async () => {
  const { employee, manager } = await createCompany();
  const { id } = await createSubmitted(employee, { amount: 100 });
  const seen = await getActiveStepId(id);

  await api("POST", `/expenses/${id}/withdraw`, { as: employee });
  await api("PATCH", `/expenses/${id}`, { as: employee, body: { amount: 10_000 } });
  await api("POST", `/expenses/${id}/submit`, { as: employee });

  assert.equal((await act(id, manager, "APPROVE", undefined, seen)).status, 409);
  assert.deepEqual(await pendingIds(manager), [id]);
  assert.equal((await act(id, manager, "APPROVE")).status, 200);
});

test("deactivating and reactivating an account ends its sessions", async () => {
  const { employee, admin } = await createCompany();
  await setUser(employee.id, admin, { active: false });
  await setUser(employee.id, admin, { active: true });
  assert.equal((await api("GET", "/auth/me", { as: employee })).status, 401);
});

test("an admin can't flood an address with invitations", async () => {
  const { admin } = await createCompany();
  const email = uniqueEmail();
  const statuses: number[] = [];
  for (let i = 0; i < 6; i++) {
    statuses.push((await api("POST", "/users/invites", { as: admin, body: { email, role: "EMPLOYEE" } })).status);
  }
  assert.deepEqual(statuses, [201, 201, 201, 201, 201, 429]);
});

test("approving and withdrawing at the same moment never leaves a mixed state", async () => {
  const { employee, manager } = await createCompany();
  for (let i = 0; i < 10; i++) {
    const { id } = await createSubmitted(employee);
    await Promise.all([
      act(id, manager, "APPROVE"),
      api("POST", `/expenses/${id}/withdraw`, { as: employee }),
    ]);
    const expense = await prisma.expense.findUniqueOrThrow({ where: { id } });
    assert.equal(expense.approvalState, "DRAFT");
    assert.equal(expense.activeStepOrder, null);
    assert.equal(expense.currentApproverRole, null);
  }
});

test("a signed token without a user id is rejected", async () => {
  await createCompany();
  const token = jwt.sign({ role: "ADMIN" }, process.env.JWT_SECRET!);
  assert.equal((await api("GET", "/auth/me", { as: { token } })).status, 401);
});
