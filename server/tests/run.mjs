// Runs the integration tests against TEST_DATABASE_URL.
//
// Tests write to the database, so this never falls back to DATABASE_URL or a
// .env file, and it refuses databases whose name does not end in "_test".
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";

const url = process.env.TEST_DATABASE_URL;

if (!url || !new URL(url).pathname.endsWith("_test")) {
  console.error(
    'Set TEST_DATABASE_URL to a disposable Postgres database whose name ends in "_test", e.g.\n' +
      "  TEST_DATABASE_URL=postgresql://postgres:password@localhost:5432/expense_test npm test"
  );
  process.exit(1);
}

const env = {
  ...process.env,
  NODE_ENV: "test",
  DATABASE_URL: url,
  JWT_SECRET: "test-secret-test-secret-test-secret",
  JWT_EXPIRES_IN: "1h",
  TRUST_PROXY: "1",
  LOG_LEVEL: "fatal",
  SMTP_URL: "", // email.test.ts starts its own mail server
};

const testFiles = readdirSync("tests")
  .filter((name) => name.endsWith(".test.ts"))
  .map((name) => `tests/${name}`);

function run(command, args) {
  const { status } = spawnSync(command, args, { stdio: "inherit", env });
  if (status !== 0) process.exit(status ?? 1);
}

run(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"]);
run(process.execPath, ["--import", "tsx", "--test", ...testFiles]);
