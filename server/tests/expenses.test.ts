import assert from "node:assert/strict";
import { test } from "node:test";

import { act, api, createCompany, createDraft, createSubmitted, createUser, pendingIds } from "./helpers.js";

test("an employee expense is approved by a manager, then an admin", async () => {
  const { employee, manager, admin } = await createCompany();
  const { id } = await createSubmitted(employee);

  assert.deepEqual(await pendingIds(manager), [id]);
  assert.deepEqual(await pendingIds(admin), []);
  assert.equal((await act(id, admin, "APPROVE")).status, 403);

  assert.equal((await act(id, manager, "APPROVE", "Fine")).body.activeStepOrder, 2);
  assert.deepEqual(await pendingIds(manager), []);
  assert.deepEqual(await pendingIds(admin), [id]);

  const final = await act(id, admin, "APPROVE");
  assert.equal(final.body.approvalState, "APPROVED");
  assert.equal(final.body.status, "APPROVED");
  assert.equal(final.body.activeStepOrder, null);
  assert.equal((await act(id, admin, "APPROVE")).status, 409);
});

test("a second manager acting too late gets a conflict, not a permission error", async () => {
  const { companyId, employee, manager } = await createCompany();
  const otherManager = await createUser("MANAGER", companyId);
  const { id } = await createSubmitted(employee);

  await act(id, manager, "APPROVE");
  assert.equal((await act(id, otherManager, "APPROVE")).status, 409);
});

test("a rejection needs a reason and ends the flow", async () => {
  const { employee, manager, admin } = await createCompany();
  const { id } = await createSubmitted(employee);

  assert.equal((await act(id, manager, "REJECT")).status, 400);
  assert.equal((await act(id, manager, "REJECT", "   ")).status, 400);
  assert.equal((await act(id, manager, "REJECT", "No receipt")).body.approvalState, "REJECTED");
  assert.equal((await act(id, admin, "APPROVE")).status, 409);
});

test("the submitter can read the approval timeline", async () => {
  const { employee, manager } = await createCompany();
  const { id } = await createSubmitted(employee);
  await act(id, manager, "APPROVE", "Fine");

  for (const path of [`/expenses/${id}`, `/approvals/history/${id}`]) {
    const res = await api("GET", path, { as: employee });
    assert.equal(res.status, 200);
    assert.equal(res.body.user.email, employee.email);
    assert.equal(res.body.approvalSteps.length, 2);
    assert.equal(res.body.approvalSteps[0].actions[0].comment, "Fine");
    assert.equal(res.body.approvalSteps[0].actions[0].actor.email, manager.email);
  }
});

test("a manager's own expense goes straight to an admin", async () => {
  const { companyId, manager, admin } = await createCompany();
  const otherManager = await createUser("MANAGER", companyId);
  const { id } = await createSubmitted(manager);

  assert.deepEqual(await pendingIds(manager), []);
  assert.deepEqual(await pendingIds(otherManager), []);
  assert.equal((await act(id, manager, "APPROVE")).status, 403);
  assert.equal((await act(id, admin, "APPROVE")).body.approvalState, "APPROVED");
});

test("nobody can approve their own expense, even after a promotion", async () => {
  const { employee, admin } = await createCompany();
  const { id } = await createSubmitted(employee);
  await api("PATCH", `/users/${employee.id}`, { as: admin, body: { role: "MANAGER" } });

  assert.deepEqual(await pendingIds(employee), []);
  assert.equal((await act(id, employee, "APPROVE")).status, 403);
});

test("drafts are visible to their creator only", async () => {
  const { employee, manager, admin } = await createCompany();
  const { id } = await createDraft(employee);

  assert.equal((await api("GET", `/expenses/${id}`, { as: employee })).status, 200);
  assert.equal((await api("GET", `/expenses/${id}`, { as: manager })).status, 404);
  assert.equal((await api("GET", `/expenses/${id}`, { as: admin })).status, 404);
  assert.deepEqual((await api("GET", "/expenses", { as: admin })).body.items, []);

  await api("POST", `/expenses/${id}/submit`, { as: employee });
  assert.equal((await api("GET", "/expenses", { as: admin })).body.items.length, 1);
});

test("drafts can be edited and deleted by their creator", async () => {
  const { employee, manager } = await createCompany();
  const { id } = await createDraft(employee);
  const path = `/expenses/${id}`;

  const edited = await api("PATCH", path, { as: employee, body: { amount: 99.99, currency: "eur" } });
  assert.equal(edited.status, 200);
  assert.equal(Number(edited.body.amount), 99.99);
  assert.equal(edited.body.currency, "EUR");
  assert.equal(edited.body.category, "Travel");

  assert.equal((await api("PATCH", path, { as: manager, body: { amount: 1 } })).status, 404);
  assert.equal((await api("DELETE", path, { as: manager })).status, 404);
  assert.equal((await api("DELETE", path, { as: employee })).status, 204);
  assert.equal((await api("GET", path, { as: employee })).status, 404);
  assert.equal((await api("POST", `${path}/submit`, { as: employee })).status, 404);
});

test("submitted expenses are locked, and status cannot be set directly", async () => {
  const { employee } = await createCompany();
  const { id } = await createSubmitted(employee);
  assert.equal((await api("PATCH", `/expenses/${id}`, { as: employee, body: { amount: 1 } })).status, 409);
  assert.equal((await api("DELETE", `/expenses/${id}`, { as: employee })).status, 409);

  const draft = await createDraft(employee);
  const res = await api("PATCH", `/expenses/${draft.id}`, {
    as: employee,
    body: { status: "APPROVED", approvalState: "APPROVED" },
  });
  assert.equal(res.status, 400);
});

test("concurrent submits and approvals succeed exactly once", async () => {
  const { companyId, employee, manager } = await createCompany();
  const otherManager = await createUser("MANAGER", companyId);
  const { id } = await createDraft(employee);

  const submits = await Promise.all(
    [1, 2, 3].map(() => api("POST", `/expenses/${id}/submit`, { as: employee }))
  );
  assert.deepEqual(submits.map((r) => r.status).sort(), [200, 409, 409]);

  const actions = await Promise.all([act(id, manager, "APPROVE"), act(id, otherManager, "REJECT", "No")]);
  assert.deepEqual(actions.map((r) => r.status).sort(), [200, 409]);

  const detail = await api("GET", `/expenses/${id}`, { as: employee });
  assert.equal(detail.body.approvalSteps[0].actions.length, 1);
});

test("amounts are stored exactly, with the decimals their currency uses", async () => {
  const { employee } = await createCompany();
  for (const [amount, currency] of [[0.07, "USD"], [1.15, "EUR"], [999999999.99, "INR"], [1500, "JPY"], [1.234, "KWD"]]) {
    const { body } = await api("POST", "/expenses", { as: employee, body: { amount, currency, category: "Travel" } });
    assert.equal(body.amount, String(amount));
  }

  // Changing only the currency must not leave decimals it doesn't have
  const { id } = await createDraft(employee, { amount: 10.5 });
  assert.equal((await api("PATCH", `/expenses/${id}`, { as: employee, body: { currency: "JPY" } })).status, 400);
});

test("companies are isolated from each other", async () => {
  const a = await createCompany();
  const b = await createCompany();
  const { id } = await createSubmitted(a.employee);

  assert.equal((await api("GET", `/expenses/${id}`, { as: b.admin })).status, 404);
  assert.equal((await act(id, b.manager, "APPROVE")).status, 404);
  assert.deepEqual(await pendingIds(b.manager), []);
});

test("invalid expense input is rejected", async () => {
  const { employee, admin } = await createCompany();
  const valid = { amount: 10, currency: "USD", category: "Travel" };
  const invalid = [
    { ...valid, amount: 0 },
    { ...valid, amount: 1.234 },
    { ...valid, amount: "10" },
    { ...valid, currency: "$$$" },
    { ...valid, currency: "ZZZ" },
    { ...valid, currency: "JPY", amount: 10.55 },
    { ...valid, category: "  " },
  ];
  for (const body of invalid) {
    assert.equal((await api("POST", "/expenses", { as: employee, body })).status, 400, JSON.stringify(body));
  }
  assert.equal((await api("POST", "/expenses", { as: admin, body: valid })).status, 403);
});
