import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { mock, test } from "node:test";
import express from "express";

import { logger } from "../src/logger.js";
import { errorHandler } from "../src/middlewares/error-handler.js";
import { requestLogger } from "../src/middlewares/request-logger.js";
import { api, createCompany, PASSWORD } from "./helpers.js";

/** Collects the log lines written while `run` is busy. */
async function captureLogs(run: () => Promise<void>): Promise<string> {
  const symbol = Object.getOwnPropertySymbols(logger).find((s) => s.description === "pino.stream")!;
  const stream = (logger as unknown as Record<symbol, { write(line: string): void }>)[symbol]!;
  const lines: string[] = [];
  const write = mock.method(stream, "write", (line: string) => void lines.push(line));
  const { level } = logger;
  logger.level = "info";
  try {
    await run();
    await new Promise((resolve) => setTimeout(resolve, 50));
  } finally {
    logger.level = level;
    write.mock.restore();
  }
  return lines.join("");
}

test("an unexpected error is logged under the request id the client gets", async () => {
  const app = express();
  app.use(requestLogger);
  app.get("/boom", () => {
    throw new Error("disk full");
  });
  app.use(errorHandler);
  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;

  let requestId: string | undefined;
  const logs = await captureLogs(async () => {
    const res = await fetch(`http://127.0.0.1:${port}/boom`);
    const body = (await res.json()) as { message: string; requestId: string };
    assert.equal(res.status, 500);
    assert.equal(body.message, "Something went wrong");
    assert.equal(res.headers.get("x-request-id"), body.requestId);
    requestId = body.requestId;
  });
  server.close();
  assert.ok(requestId && logs.includes(requestId) && logs.includes("disk full"));
});

test("passwords, tokens and query strings are never logged", async () => {
  const { employee, manager } = await createCompany();
  const logs = await captureLogs(async () => {
    await api("POST", "/auth/login", { body: { email: employee.email, password: PASSWORD } });
    await api("GET", "/approvals/pending?q=secret-name", { as: manager });
  });
  assert.ok(logs.includes("/approvals/pending"));
  for (const secret of [PASSWORD, employee.email, manager.token, "secret-name"]) {
    assert.ok(!logs.includes(secret), secret);
  }
});
