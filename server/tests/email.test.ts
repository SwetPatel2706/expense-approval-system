// Runs the app with a mail server configured.
import assert from "node:assert/strict";
import { after, test } from "node:test";

import { startMailServer } from "./mail-server.js";

const mail = await startMailServer();
after(() => mail.close());
Object.assign(process.env, {
  SMTP_URL: mail.url,
  EMAIL_FROM: "Nexus <no-reply@example.test>",
  APP_URL: "https://app.example.test/",
});
// Loaded after the settings above, because the app reads them once
const { api, createCompany, PASSWORD, prisma, uniqueEmail } = await import("./helpers.js");

const signUp = (email: string) =>
  api("POST", "/auth/register", { body: { companyName: "Acme", firstName: "Ada", email } });
const complete = (token: string | undefined, password = PASSWORD) =>
  api("POST", "/auth/complete-registration", { body: { token, password } });
const reset = (token: string | undefined, password: string) =>
  api("POST", "/auth/reset-password", { body: { token, password } });
const logIn = (email: string, password: string) =>
  api("POST", "/auth/login", { body: { email, password } });

test("an account exists only once its email address is confirmed", async () => {
  const email = uniqueEmail();
  assert.equal((await signUp(email)).status, 202);
  assert.equal(await prisma.user.count({ where: { email } }), 0);

  const { token } = await mail.receive(email);
  assert.equal((await complete("wrong")).status, 400);
  const session = await complete(token);
  assert.equal(session.status, 201);
  assert.deepEqual(
    [session.body.user.email, session.body.user.role, session.body.user.companyName],
    [email, "ADMIN", "Acme"]
  );
  assert.equal((await complete(token)).status, 400, "the link works once");
});

test("signing up with someone else's address doesn't keep them out", async () => {
  const { admin, companyId } = await createCompany();
  const email = uniqueEmail();
  await signUp(email);
  await mail.receive(email);

  const invited = await api("POST", "/users/invites", { as: admin, body: { email, role: "MANAGER" } });
  assert.equal(invited.status, 201);
  assert.equal(invited.body.token, undefined, "only the mailbox owner gets the link");
  const joined = await api("POST", "/auth/accept-invite", {
    body: { token: (await mail.receive(email)).token, firstName: "Ada", password: PASSWORD },
  });
  assert.equal(joined.body.user.companyId, companyId);
});

test("signing up doesn't reveal that an address has an account", async () => {
  const { employee } = await createCompany();
  assert.deepEqual(await signUp(employee.email), await signUp(uniqueEmail()));
  assert.match((await mail.receive(employee.email)).subject, /already have/);
});

test("expired registration links don't work", async () => {
  const email = uniqueEmail();
  await signUp(email);
  const { token } = await mail.receive(email);
  await prisma.pendingRegistration.updateMany({ where: { email }, data: { expiresAt: new Date(0) } });
  assert.equal((await complete(token)).status, 400);
});

test("a forgotten password can be reset once, which ends every session", async () => {
  const { employee, companyId } = await createCompany();
  const forgot = () => api("POST", "/auth/forgot-password", { body: { email: employee.email } });
  await forgot();
  const first = await mail.receive(employee.email);
  await forgot();
  const second = await mail.receive(employee.email);

  assert.equal((await reset(first.token, "short")).status, 400);
  const results = await Promise.all([reset(first.token, "new-password-1"), reset(first.token, "new-password-1")]);
  assert.deepEqual(results.map((r) => r.status).sort(), [204, 400]);

  assert.equal((await reset(second.token, "new-password-2")).status, 400, "older links stop working");
  assert.equal((await api("GET", "/auth/me", { as: employee })).status, 401);
  assert.equal((await logIn(employee.email, PASSWORD)).status, 401);
  assert.equal((await logIn(employee.email, "new-password-1")).status, 200);
  assert.equal(await prisma.auditLog.count({ where: { companyId, action: "user.password_reset" } }), 1);
});

test("a reset wins over a password change with the old password", async () => {
  for (let i = 0; i < 5; i++) {
    const { employee } = await createCompany();
    await api("POST", "/auth/forgot-password", { body: { email: employee.email } });
    const { token } = await mail.receive(employee.email);
    const [resetResult, change] = await Promise.all([
      reset(token, "owner-password"),
      api("POST", "/auth/change-password", {
        as: employee,
        body: { currentPassword: PASSWORD, newPassword: "attacker-password" },
      }),
    ]);
    // Either order is fine, but never both, and never a server error
    assert.deepEqual([resetResult.status, change.status].filter((s) => s < 300).length, 1);
    assert.ok(resetResult.status < 500 && change.status < 500);
    const winner = resetResult.status === 204 ? "owner-password" : "attacker-password";
    assert.equal((await logIn(employee.email, winner)).status, 200);
  }
});

test("asking for a reset looks the same for unknown and deactivated accounts", async () => {
  const { employee, manager } = await createCompany();
  const forgot = (email: string) => api("POST", "/auth/forgot-password", { body: { email } });
  await forgot(manager.email);
  const { token } = await mail.receive(manager.email);
  await prisma.user.updateMany({
    where: { id: { in: [employee.id, manager.id] } },
    data: { deletedAt: new Date() },
  });

  assert.deepEqual(await forgot(employee.email), await forgot(uniqueEmail()));
  assert.equal(await prisma.passwordReset.count({ where: { userId: employee.id } }), 0);
  assert.equal((await reset(token, "new-password-1")).status, 400);
});

test("nobody can flood an address with emails", async () => {
  const { employee } = await createCompany();
  const statuses: number[] = [];
  for (let i = 0; i < 6; i++) {
    statuses.push((await api("POST", "/auth/forgot-password", { body: { email: employee.email } })).status);
  }
  assert.deepEqual(statuses, [202, 202, 202, 202, 202, 429]);
});

test("the admin hears about it when an invitation can't be sent", async () => {
  const { admin } = await createCompany();
  const invite = () =>
    api("POST", "/users/invites", { as: admin, body: { email: "someone@example.test", role: "EMPLOYEE" } });

  mail.setFailing(true);
  const failed = await invite();
  mail.setFailing(false);
  assert.equal(failed.status, 502);
  assert.equal(failed.body.errorCode, "EMAIL_NOT_SENT");
  assert.equal((await invite()).status, 201);
});
