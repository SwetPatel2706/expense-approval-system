import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { after } from "node:test";
import type { Role } from "@prisma/client";
import bcrypt from "bcryptjs";

import app from "../src/app.js";
import prisma from "../src/db.js";
import { createSession, sessionUserSelect, type SafeUser } from "../src/services/session.service.js";

export { prisma };

const server = app.listen(0);
const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

after(async () => {
  server.close();
  await prisma.$disconnect();
});

export const PASSWORD = "correct-horse-1";
const passwordHash = bcrypt.hashSync(PASSWORD, 4);

export const uniqueEmail = () => `${randomUUID()}@example.test`;

export type TestUser = SafeUser & { token: string };

/** Creates a user directly in the database and signs a token for them. */
export async function createUser(role: Role, companyId: string): Promise<TestUser> {
  const user = await prisma.user.create({
    data: {
      email: uniqueEmail(),
      firstName: role,
      passwordHash,
      role,
      companyId,
    },
    select: sessionUserSelect,
  });
  const session = createSession(user);
  return { ...session.user, token: session.token };
}

export async function newCompanyId(): Promise<string> {
  return (await prisma.company.create({ data: { name: "Test Co" } })).id;
}

export async function createCompany() {
  const companyId = await newCompanyId();
  const [employee, manager, admin] = await Promise.all([
    createUser("EMPLOYEE", companyId),
    createUser("MANAGER", companyId),
    createUser("ADMIN", companyId),
  ]);
  return { companyId, employee, manager, admin };
}

interface RequestOptions {
  as?: { token: string };
  body?: unknown;
  rawBody?: string;
  ip?: string;
}

/** Sends a request. Each call uses its own client IP unless one is given. */
export async function api(method: string, path: string, options: RequestOptions = {}) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Forwarded-For": options.ip ?? randomIp(),
  };
  if (options.as) headers.Authorization = `Bearer ${options.as.token}`;

  const res = await fetch(baseUrl + path, {
    method,
    headers,
    body: options.rawBody ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
  });
  const text = await res.text();
  const isJson = res.headers.get("content-type")?.includes("application/json");
  return { status: res.status, body: isJson ? JSON.parse(text) : text };
}

const randomByte = () => Math.floor(Math.random() * 254) + 1;
const randomIp = () => `10.${randomByte()}.${randomByte()}.${randomByte()}`;

export async function createDraft(as: TestUser, body: Record<string, unknown> = {}) {
  const res = await api("POST", "/expenses", {
    as,
    body: { amount: 120.5, currency: "USD", category: "Travel", ...body },
  });
  if (res.status !== 201) throw new Error(`Could not create expense: ${JSON.stringify(res.body)}`);
  return res.body as { id: string };
}

export async function createSubmitted(as: TestUser, body: Record<string, unknown> = {}) {
  const expense = await createDraft(as, body);
  const res = await api("POST", `/expenses/${expense.id}/submit`, { as });
  if (res.status !== 200) throw new Error(`Could not submit expense: ${JSON.stringify(res.body)}`);
  return expense;
}

/** Id of the step an expense is waiting on, or a made-up one if there is none. */
export async function getActiveStepId(expenseId: string): Promise<string> {
  const expense = await prisma.expense.findUnique({
    where: { id: expenseId },
    include: { approvalSteps: { where: { deletedAt: null } } },
  });
  const step = expense?.approvalSteps.find((s) => s.stepOrder === expense.activeStepOrder);
  return step?.id ?? "none";
}

/** Decides on an expense as it is now, or as it was at `stepId`. */
export async function act(
  id: string,
  as: TestUser,
  action: "APPROVE" | "REJECT",
  comment?: string,
  stepId?: string
) {
  const body = { action, comment, stepId: stepId ?? (await getActiveStepId(id)) };
  return api("POST", `/approvals/${id}/act`, { as, body });
}

export const pendingIds = async (as: TestUser) =>
  ((await api("GET", "/approvals/pending", { as })).body.items as { id: string }[]).map((e) => e.id);
