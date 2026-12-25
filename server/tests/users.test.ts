import assert from "node:assert/strict";
import { test } from "node:test";

import { PASSWORD, api, createCompany, prisma, uniqueEmail, type TestUser } from "./helpers.js";

const invite = (as: TestUser, email: string, role = "MANAGER") =>
  api("POST", "/users/invites", { as, body: { email, role } });

const accept = (token: string) =>
  api("POST", "/auth/accept-invite", {
    body: { token, firstName: "New", lastName: "Person", password: PASSWORD },
  });

test("an invited user joins the admin's company with the chosen role", async () => {
  const { admin, companyId } = await createCompany();
  const email = uniqueEmail();
  const created = await invite(admin, email);
  assert.equal(created.status, 201);
  assert.equal((await api("GET", "/users/invites", { as: admin })).body.length, 1);

  const joined = await accept(created.body.token);
  assert.equal(joined.status, 201);
  assert.deepEqual(
    [joined.body.user.email, joined.body.user.role, joined.body.user.companyId],
    [email, "MANAGER", companyId]
  );

  assert.equal((await accept(created.body.token)).status, 400);
  assert.equal((await api("GET", "/users/invites", { as: admin })).body.length, 0);
  assert.equal((await invite(admin, email)).status, 409);
});

test("invite tokens are stored hashed and only returned on creation", async () => {
  const { admin } = await createCompany();
  const { body } = await invite(admin, uniqueEmail());
  const row = await prisma.userInvite.findUniqueOrThrow({ where: { id: body.invite.id } });

  assert.notEqual(row.tokenHash, body.token);
  const list = JSON.stringify((await api("GET", "/users/invites", { as: admin })).body);
  assert.ok(!list.includes(body.token) && !list.includes(row.tokenHash));
});

test("expired, replaced and cancelled invites do not work", async () => {
  const { admin } = await createCompany();

  const expired = (await invite(admin, uniqueEmail())).body;
  await prisma.userInvite.update({ where: { id: expired.invite.id }, data: { expiresAt: new Date(0) } });
  assert.equal((await accept(expired.token)).status, 400);

  const email = uniqueEmail();
  const first = (await invite(admin, email)).body;
  const second = (await invite(admin, email)).body;
  assert.equal((await accept(first.token)).status, 400);
  assert.equal((await api("DELETE", `/users/invites/${second.invite.id}`, { as: admin })).status, 204);
  assert.equal((await accept(second.token)).status, 400);
});

test("admins can change roles and deactivate colleagues, but not themselves", async () => {
  const { admin, employee } = await createCompany();
  const update = (id: string, body: unknown) => api("PATCH", `/users/${id}`, { as: admin, body });

  assert.equal((await update(employee.id, { role: "MANAGER" })).body.role, "MANAGER");
  assert.equal((await update(employee.id, { active: false })).body.active, false);
  assert.equal((await api("GET", "/expenses", { as: employee })).status, 401);
  assert.equal((await update(employee.id, { active: true })).body.active, true);
  const login = await api("POST", "/auth/login", { body: { email: employee.email, password: PASSWORD } });
  assert.equal(login.status, 200);

  assert.equal((await update(admin.id, { active: false })).status, 403);
  assert.equal((await update(employee.id, {})).status, 400);
});

test("user management is limited to admins of the same company", async () => {
  const a = await createCompany();
  const b = await createCompany();

  for (const as of [a.employee, a.manager]) {
    assert.equal((await api("GET", "/users", { as })).status, 403);
    assert.equal((await invite(as, uniqueEmail())).status, 403);
  }
  const crossCompany = await api("PATCH", `/users/${b.employee.id}`, {
    as: a.admin,
    body: { role: "ADMIN" },
  });
  assert.equal(crossCompany.status, 404);

  const users = await api("GET", "/users", { as: a.admin });
  assert.equal(users.body.length, 3);
  assert.ok(!JSON.stringify(users.body).includes("passwordHash"));
});
