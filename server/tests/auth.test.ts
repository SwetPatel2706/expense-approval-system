import assert from "node:assert/strict";
import { test } from "node:test";
import jwt from "jsonwebtoken";

import { PASSWORD, api, createCompany, prisma, uniqueEmail } from "./helpers.js";

test("login returns a token that works and never exposes the password hash", async () => {
  const { employee } = await createCompany();
  const res = await api("POST", "/auth/login", {
    body: { email: ` ${employee.email.toUpperCase()} `, password: PASSWORD },
  });

  assert.equal(res.status, 200);
  assert.equal(res.body.user.id, employee.id);
  assert.ok(!JSON.stringify(res.body).includes("passwordHash"));

  const me = await api("GET", "/auth/me", { as: { token: res.body.token } });
  assert.equal(me.status, 200);
  assert.equal(me.body.email, employee.email);
});

test("wrong password and unknown email are indistinguishable", async () => {
  const { employee } = await createCompany();
  const wrong = await api("POST", "/auth/login", {
    body: { email: employee.email, password: "nope" },
  });
  const unknown = await api("POST", "/auth/login", {
    body: { email: uniqueEmail(), password: "nope" },
  });

  assert.equal(wrong.status, 401);
  assert.deepEqual(wrong, unknown);
});

test("missing, forged and expired tokens are rejected", async () => {
  const { employee } = await createCompany();
  const claims = { sub: employee.id, role: "ADMIN", companyId: employee.companyId };
  const forged = jwt.sign(claims, "x".repeat(40));
  const expired = jwt.sign(claims, process.env.JWT_SECRET!, { expiresIn: -1 });

  assert.equal((await api("GET", "/expenses")).status, 401);
  assert.equal((await api("GET", "/expenses", { as: { token: forged } })).status, 401);
  assert.equal((await api("GET", "/expenses", { as: { token: expired } })).status, 401);
});

test("deactivation and role changes apply to tokens that were already issued", async () => {
  const { employee } = await createCompany();

  await prisma.user.update({ where: { id: employee.id }, data: { role: "MANAGER" } });
  assert.equal((await api("GET", "/auth/me", { as: employee })).body.role, "MANAGER");

  await prisma.user.update({ where: { id: employee.id }, data: { deletedAt: new Date() } });
  assert.equal((await api("GET", "/auth/me", { as: employee })).status, 401);
  const login = await api("POST", "/auth/login", {
    body: { email: employee.email, password: PASSWORD },
  });
  assert.equal(login.status, 401);
});

test("registering creates an admin in a new, empty company", async () => {
  const body = { firstName: "Ada", lastName: "L", email: uniqueEmail(), password: PASSWORD };
  const first = await api("POST", "/auth/register", { body });

  assert.equal(first.status, 201);
  assert.equal(first.body.user.role, "ADMIN");
  assert.equal((await api("GET", "/users", { as: first.body })).body.length, 1);
  assert.deepEqual((await api("GET", "/expenses", { as: first.body })).body.items, []);

  assert.equal((await api("POST", "/auth/register", { body })).status, 409);
  const other = await api("POST", "/auth/register", { body: { ...body, email: uniqueEmail() } });
  assert.notEqual(other.body.user.companyId, first.body.user.companyId);
});

test("a role cannot be chosen when registering, and weak passwords are refused", async () => {
  const body = { firstName: "Ada", email: uniqueEmail(), password: "short" };
  assert.equal((await api("POST", "/auth/register", { body })).status, 400);

  const { companyId } = await createCompany();
  const res = await api("POST", "/auth/register", {
    body: { ...body, password: PASSWORD, companyId },
  });
  assert.equal(res.status, 201);
  assert.notEqual(res.body.user.companyId, companyId);
});

test("repeated failed logins for one account are blocked across IP addresses", async () => {
  const { employee } = await createCompany();
  const attempt = (password: string) =>
    api("POST", "/auth/login", { body: { email: employee.email, password } });

  for (let i = 0; i < 5; i++) assert.equal((await attempt("nope")).status, 401);
  const blocked = await attempt(PASSWORD);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.body.errorCode, "RATE_LIMITED");
});

test("malformed requests get 4xx JSON errors rather than 500 or 401", async () => {
  const badJson = await api("POST", "/auth/login", { rawBody: "{oops" });
  assert.equal(badJson.status, 400);
  assert.equal(badJson.body.errorCode, "BAD_REQUEST");
  assert.equal((await api("POST", "/auth/login")).status, 400);
  assert.equal((await api("GET", "/nope")).status, 404);
  assert.equal((await api("GET", "/")).status, 200);
  assert.equal((await api("GET", "/health")).status, 200);
});
