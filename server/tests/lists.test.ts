import assert from "node:assert/strict";
import { test } from "node:test";

import { act, api, createCompany, createDraft, createSubmitted, prisma, type TestUser } from "./helpers.js";

/** Follows nextCursor to the end and returns the ids of every page. */
async function readPages(path: string, as: TestUser): Promise<string[][]> {
  const pages: string[][] = [];
  let cursor: string | null = null;
  do {
    const { status, body } = await api("GET", path + (cursor ? `&cursor=${cursor}` : ""), { as });
    assert.equal(status, 200);
    pages.push(body.items.map((e: { id: string }) => e.id));
    cursor = body.nextCursor;
  } while (cursor);
  return pages;
}

test("expenses are paged newest first without gaps, even when dates are equal", async () => {
  const { employee } = await createCompany();
  const ids: string[] = [];
  for (let i = 0; i < 5; i++) ids.push((await createDraft(employee)).id);
  await prisma.expense.updateMany({ where: { id: { in: ids } }, data: { createdAt: new Date() } });

  const pages = await readPages("/expenses?limit=2", employee);
  assert.deepEqual(pages.map((p) => p.length), [2, 2, 1]);
  assert.deepEqual(pages.flat().sort(), [...ids].sort());
});

test("expenses can be filtered by state", async () => {
  const { employee } = await createCompany();
  const draft = await createDraft(employee);
  const submitted = await createSubmitted(employee);
  assert.deepEqual(await readPages("/expenses?state=DRAFT", employee), [[draft.id]]);
  assert.deepEqual(await readPages("/expenses?state=IN_REVIEW", employee), [[submitted.id]]);
});

test("pending approvals are paged oldest first and searchable", async () => {
  const { employee, manager } = await createCompany();
  const first = await createSubmitted(employee);
  const second = await createSubmitted(employee, { amount: 75, category: "Meals" });
  const third = await createSubmitted(employee, { amount: 33.5, category: "Software" });

  assert.deepEqual(await readPages("/approvals/pending?limit=2", manager), [[first.id, second.id], [third.id]]);
  assert.deepEqual(await readPages("/approvals/pending?q=MEAL", manager), [[second.id]]);
  assert.deepEqual(await readPages("/approvals/pending?q=$33.50", manager), [[third.id]]);
  assert.deepEqual(await readPages("/approvals/pending?q=employee%20software", manager), [[third.id]]);
  assert.deepEqual(await readPages("/approvals/pending?q=nothing", manager), [[]]);
});

test("invalid paging parameters are refused", async () => {
  const { employee } = await createCompany();
  for (const query of ["limit=0", "limit=1000", "cursor=nonsense", "state=PAID"]) {
    assert.equal((await api("GET", `/expenses?${query}`, { as: employee })).status, 400, query);
  }
});

test("the summary counts and totals what the list shows", async () => {
  const { employee, manager, admin } = await createCompany();
  await createDraft(employee, { amount: 999 });
  const a = await createSubmitted(employee, { amount: 0.1 });
  await createSubmitted(employee, { amount: 0.2 });
  await createSubmitted(employee, { amount: 40, currency: "EUR" });
  await act(a.id, manager, "REJECT", "No");

  const expected = {
    counts: { DRAFT: 0, IN_REVIEW: 2, APPROVED: 0, REJECTED: 1 },
    submittedTotals: [{ currency: "EUR", amount: "40" }, { currency: "USD", amount: "0.3" }],
  };
  assert.deepEqual((await api("GET", "/expenses/summary", { as: admin })).body, { ...expected, awaitingMyDecision: 0 });
  assert.deepEqual((await api("GET", "/expenses/summary", { as: employee })).body, {
    ...expected,
    counts: { ...expected.counts, DRAFT: 1 },
    awaitingMyDecision: 0,
  });
  assert.equal((await api("GET", "/expenses/summary", { as: manager })).body.awaitingMyDecision, 2);
});

test("the detail view says what each person may do", async () => {
  const { employee, manager, admin } = await createCompany();
  const { id } = await createDraft(employee);
  const permissions = async (as: TestUser) => (await api("GET", `/expenses/${id}`, { as })).body.permissions;

  assert.deepEqual(await permissions(employee), { canEdit: true, canWithdraw: false, canDecide: false });
  await api("POST", `/expenses/${id}/submit`, { as: employee });
  assert.deepEqual(await permissions(employee), { canEdit: false, canWithdraw: true, canDecide: false });
  assert.deepEqual(await permissions(manager), { canEdit: false, canWithdraw: false, canDecide: true });
  assert.deepEqual(await permissions(admin), { canEdit: false, canWithdraw: false, canDecide: false });

  // Decisions from before a withdrawal don't count against the manager
  await act(id, manager, "APPROVE");
  await api("POST", `/expenses/${id}/withdraw`, { as: employee });
  await api("POST", `/expenses/${id}/submit`, { as: employee });
  assert.equal((await permissions(manager)).canDecide, true);
});

test("only admins can read the audit log, and only their own company's", async () => {
  const a = await createCompany();
  const b = await createCompany();
  const { id } = await createSubmitted(a.employee);
  assert.equal((await api("GET", "/company/audit-log", { as: a.manager })).status, 403);
  assert.deepEqual((await api("GET", "/company/audit-log", { as: b.admin })).body.items, []);
  const [entry] = (await api("GET", "/company/audit-log", { as: a.admin })).body.items;
  assert.deepEqual([entry.action, entry.entityId, entry.actor.email], ["expense.submitted", id, a.employee.email]);
});
