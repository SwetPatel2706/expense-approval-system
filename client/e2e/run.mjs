// End-to-end test: a company signs up, invites people, and an expense goes from
// draft to approved, in a real browser against the production build.
//
// Needs the server's dependencies and a disposable database, like the server's
// own tests. Uses Playwright's Chromium, or an installed browser if E2E_CHANNEL
// is set (e.g. "chrome").
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:net';
import path from 'node:path';
import { chromium } from 'playwright';

const clientDir = path.resolve(import.meta.dirname, '..');
const outDir = path.join(clientDir, 'node_modules/.cache/e2e');
const serverDir = path.resolve(clientDir, '../server');
const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl || !new URL(databaseUrl).pathname.endsWith('_test')) {
    console.error('Set TEST_DATABASE_URL to a disposable Postgres database whose name ends in "_test"');
    process.exit(1);
}

async function getFreePort() {
    const server = createServer().listen(0, '127.0.0.1');
    await once(server, 'listening');
    const { port } = server.address();
    server.close();
    return port;
}

const [apiPort, clientPort] = [await getFreePort(), await getFreePort()];
const appUrl = `http://localhost:${clientPort}`;
const env = {
    ...process.env,
    NODE_ENV: 'test',
    PORT: String(apiPort),
    DATABASE_URL: databaseUrl,
    JWT_SECRET: 'test-secret-test-secret-test-secret',
    LOG_LEVEL: 'warn',
    SMTP_URL: '',
    VITE_API_URL: '',
    VITE_API_PROXY_TARGET: `http://127.0.0.1:${apiPort}`,
};

function run(command, args, cwd) {
    const { status } = spawnSync(command, args, { cwd, env, stdio: ['ignore', 'ignore', 'inherit'] });
    if (status !== 0) throw new Error(`${command} ${args.join(' ')} failed`);
}

async function waitFor(url) {
    for (let i = 0; i < 100; i++) {
        const ok = await fetch(url).then((res) => res.ok, () => false);
        if (ok) return;
        await new Promise((resolve) => setTimeout(resolve, 200));
    }
    throw new Error(`${url} did not start`);
}

const node = process.execPath;
run(node, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], serverDir);
run(node, ['node_modules/vite/bin/vite.js', 'build', '--outDir', outDir, '--emptyOutDir', '--logLevel', 'error'], clientDir);

const processes = [
    spawn(node, ['--import', 'tsx', 'src/server.ts'], { cwd: serverDir, env, stdio: 'inherit' }),
    spawn(
        node,
        ['node_modules/vite/bin/vite.js', 'preview', '--outDir', outDir, '--port', String(clientPort), '--strictPort'],
        { cwd: clientDir, env, stdio: ['ignore', 'ignore', 'inherit'] },
    ),
];
let browser;

try {
    await Promise.all([waitFor(`http://127.0.0.1:${apiPort}/health`), waitFor(appUrl)]);
    browser = await chromium.launch({ channel: process.env.E2E_CHANNEL || undefined });
    await runScenario();
    console.log('End-to-end test passed');
} catch (err) {
    console.error(err);
    process.exitCode = 1;
} finally {
    await browser?.close();
    for (const child of processes) child.kill();
}

/** Opens a separate browser session, as if on a person's own computer. */
async function openSession(name, problems) {
    const context = await browser.newContext();
    context.setDefaultTimeout(10_000);
    const page = await context.newPage();
    page.on('pageerror', (err) => problems.push(`${name}: ${err.message}`));
    page.on('console', (message) => {
        // Icons and fonts come from Google, which may be unreachable where this runs
        if (message.type() === 'error' && !message.text().includes('net::ERR_')) {
            problems.push(`${name}: ${message.text()}`);
        }
    });
    return page;
}

async function runScenario() {
    const problems = [];
    const password = `pw-${randomUUID()}`;
    const email = (name) => `${name}-${randomUUID()}@example.test`;

    const admin = await openSession('admin', problems);
    await admin.goto(appUrl);
    await admin.getByRole('link', { name: 'Get started' }).first().click();
    await admin.getByLabel('Full Name').fill('Ada Admin');
    await admin.getByLabel('Company Name').fill('Acme');
    await admin.getByLabel('Work Email').fill(email('admin'));
    await admin.getByLabel('Password', { exact: true }).fill(password);
    await admin.getByRole('button', { name: 'Create Account' }).click();
    await admin.waitForURL('**/dashboard');

    const invite = async (name, role) => {
        await admin.getByRole('link', { name: 'User Management' }).click();
        await admin.getByLabel('Email Address').fill(email(name));
        await admin.locator('#invite-role').selectOption(role);
        await admin.getByRole('button', { name: 'Invite', exact: true }).click();
        const link = admin.locator('#invite-link');
        await link.waitFor();
        await admin.waitForFunction(
            ([selector, start]) => document.querySelector(selector)?.labels[0]?.textContent.includes(start),
            ['#invite-link', `${name}-`],
        );

        const page = await openSession(name, problems);
        await page.goto(await link.inputValue());
        await page.getByLabel('Full Name').fill(`${name} Person`);
        await page.getByLabel('Password', { exact: true }).fill(password);
        await page.getByRole('button', { name: 'Join Team' }).click();
        await page.waitForURL('**/dashboard');
        return page;
    };
    const manager = await invite('mark', 'MANAGER');
    const employee = await invite('emma', 'EMPLOYEE');

    await employee.getByRole('link', { name: 'My Expenses' }).click();
    await employee.getByRole('link', { name: 'Create Expense' }).first().click();
    await employee.getByLabel('Amount').fill('1234.5');
    await employee.getByRole('button', { name: 'Save draft' }).click();
    await employee.getByText('$1,234.50').waitFor();
    const expenseUrl = employee.url();
    await employee.getByRole('button', { name: 'Submit for approval' }).click();
    await employee.getByRole('button', { name: 'Withdraw' }).waitFor();

    const approve = async (page) => {
        await page.getByRole('link', { name: 'Approvals', exact: true }).click();
        await page.getByText('emma Person').waitFor();
        await page.goto(expenseUrl); // Also checks that a reload keeps the session
        await page.getByRole('button', { name: 'Approve' }).click();
        await page.getByRole('button', { name: 'Confirm Approval' }).click();
        await page.getByText('Expense approved').waitFor();
    };
    await approve(manager);
    await approve(admin);

    await employee.reload();
    await employee.getByText('Approved by mark Person').waitFor();
    await employee.getByText('Approved by Ada Admin').waitFor();
    if (process.env.E2E_SCREENSHOTS) {
        await employee.screenshot({ path: path.join(process.env.E2E_SCREENSHOTS, 'detail.png'), fullPage: true });
        await admin.getByRole('link', { name: 'Dashboard' }).click();
        await admin.getByText('Total', { exact: false }).first().waitFor();
        await admin.screenshot({ path: path.join(process.env.E2E_SCREENSHOTS, 'dashboard.png'), fullPage: true });
        await admin.locator('a[href="/account"]').click();
        await admin.getByLabel('New password').waitFor();
        await admin.screenshot({ path: path.join(process.env.E2E_SCREENSHOTS, 'account.png'), fullPage: true });
        await admin.goto(`${appUrl}/accept-invite`);
        await admin.getByLabel('Full Name').waitFor();
        await admin.screenshot({ path: path.join(process.env.E2E_SCREENSHOTS, 'invite.png'), fullPage: true });
    }

    // Includes anything the Content-Security-Policy blocked
    assert.deepEqual(problems, []);
}
