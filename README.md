# Expense Approval System

Modern, full‑stack expense management and approval workflow app built with the **PERN** stack and a responsive dashboard UI.

---

## Live Demo

- **App**: [https://expense-approval-system-client-kzmvuqrps.vercel.app/](https://expense-approval-system-client-kzmvuqrps.vercel.app/)

This repo is structured as a monorepo with `client` (React) and `server` (Node/Express) apps.

---

## What this project showcases

- **Real-world domain modeling**: multi-step expense approvals (Employee → Manager → Admin) with explicit lifecycle.
- **Role-based access control**: per‑company data isolation and authorization enforced on the backend.
- **Full-stack TypeScript**: typed API layer with request validation, and PostgreSQL via Prisma ORM.
- **Production-focused setup**: Docker, environment-based config, and Vercel-ready builds for both client and server.
- **Responsive dashboard UI**: sidebar layout that adapts cleanly from desktop to mobile.

---

## Problem

In many organizations, expense management is still handled through:

- Email threads and ad-hoc chat messages
- Spreadsheets with no single source of truth
- Unclear approval chains and delayed decisions
- No structured audit trail

This leads to:

- Lack of transparency into who needs to approve what
- Delayed or lost approvals
- Poor tracking and reporting
- Difficulty scaling across teams or companies

---

## Solution

This system provides a structured, role-based platform where:

- **Employees** submit expenses (amount, currency, category), keep drafts, and submit for approval.
- **Managers** and **Admins** review and approve or reject in a defined order (Manager → Admin).
- All actions are tracked with a full approval history and audit trail.
- The expense lifecycle is explicit: Draft → In Review → Approved or Rejected.
- Data is isolated by company so multi-tenant use is safe.

---

## User Roles

**Employee**

- Create and manage expense requests
- Edit or delete an expense while it is still a **Draft**
- Submit expenses for approval, or withdraw them again while they are in review
- View personal expense list and status (Draft, In Review, Approved, Rejected)
- View expense detail and approval timeline

**Manager**

- Everything an Employee can do for their own expenses
- View **Pending approvals** where they are the first approver
- Approve with an optional comment, or reject with a reason
- View approval history for expenses they act on

**Admin**

- View every submitted expense in the company (read-only list)
- Act as the final approver on the approval chain
- Approve with an optional comment, or reject with a reason
- Invite users, change their roles, and deactivate or reactivate accounts
- Name the company, and read its audit log through the API

---

## Expense Lifecycle

**Draft → Submitted (In Review) → Approved / Rejected**

| State      | Description |
|-----------|-------------|
| **Draft** | Editable and deletable; visible only to the creator. |
| **In Review** | Submitted; locked from editing; moves through Manager then Admin. Its owner can withdraw it, which makes it a Draft again. |
| **Approved / Rejected** | Final state; stored for audit and reporting. |

Approval order: **Manager** (step 1) → **Admin** (step 2). Both must approve for an expense to be fully approved; any rejection ends the flow. A Manager's own expense skips step 1 and goes straight to an Admin.

- Nobody can make both decisions on an expense, even if they are promoted in between.
- If no other Manager is active, step 1 is skipped, both at submission and when the last Manager leaves.
- An expense that nobody else could approve is refused at submission.
- After a withdrawal, earlier decisions stay on record, but every approval is needed again.

---

## UI & UX Highlights

- **Dashboard** with total submitted (per currency), in-review, approved, and rejected expenses.
- **Sidebar navigation** with clear separation of Dashboard, My Expenses, and Approvals.
- **Responsive layout** designed to work well on desktop and mobile (no horizontal scrolling; content reflows under the sidebar).
- **Empty states, loaders, and toast notifications** for friendly feedback.

---

## Security & Access Control

- Role-based access (Employee, Manager, Admin) enforced on the backend.
- Company-level data isolation (users only see data for their company).
- Draft expenses visible only to the creator.
- Backend-enforced authorization on every API request.
- No self-approval: the API refuses any decision on your own expense.
- Role changes and deactivations apply immediately, because every request re-checks the account.
- Failed logins are rate limited per IP address, and per account from any address. Counters are kept in PostgreSQL, so all server instances share them.
- Changing or resetting a password signs the user out everywhere else.
- Submissions, decisions, invitations and access changes are written to an audit log in the same transaction. It records who, what and when.
- The hosting configuration sends a strict Content-Security-Policy (`client/vercel.json` and `client/nginx.conf`; keep them in line).
- Logs are JSON lines without headers, query strings or bodies. A 500 response includes a `requestId` that finds its log entry.
- The session token is kept in `sessionStorage`. It survives a page reload and ends when the tab closes or after `JWT_EXPIRES_IN` (8 hours by default).

### How people get an account

- **Sign up** (`/register`) creates a new, empty company with you as its Admin.
- **Invitation**: an Admin invites an address under _User Management_. The link works once and expires after 7 days.

Whether the server sends email decides how this works:

| | With `SMTP_URL` | Without |
| --- | --- | --- |
| Sign-up | The account is created once the emailed link is opened | The account is created right away, unverified |
| Invitation | Emailed to the person | The Admin gets a link to pass on |
| Forgotten password | Reset through an emailed link | Not possible |

Admins can't reset a colleague's password. They could otherwise sign in as a Manager and approve an expense alone.

Not implemented yet: receipt uploads, social sign-in, and a page for the audit log.

---

## Technology Stack

**Backend**

- Node.js & Express.js
- PostgreSQL (e.g. Neon) & Prisma ORM
- TypeScript
- Zod (validation)

**Frontend**

- React (Vite)
- TypeScript
- React Router, Zustand
- Lucide React (icons)

---

## Running the project locally

### 1. Clone and install

```bash
git clone <this-repo-url>
cd expense-approval-system

# Install dependencies
cd server && npm install
cd ../client && npm install
```

### 2. Environment variables

- **server**: `cp server/.env.example server/.env`, then set `DATABASE_URL` (any PostgreSQL database) and `JWT_SECRET` (at least 32 characters). The API also reads `.env.local`, which takes precedence, but the Prisma commands below only read `.env`.
- To send email, set `SMTP_URL`, `EMAIL_FROM` and `APP_URL` as well.
- **client**: nothing to set locally. The Vite dev server proxies `/api` to `http://localhost:5001`. Set `VITE_API_URL` only when the API is on another origin.
- **Root `.env`** is only used by Docker Compose, see below.

All `.env` files are gitignored. Use Vercel (or your host) Environment Variables for production; do not put real secrets in the repo.

### 3. Database migration & seed (server)

From the `server` directory:

```bash
npm run migrate:deploy
npm run seed
```

The seed creates three demo users in one company, all with the password `password123`. It refuses databases that are not on this machine.

| Email | Role |
| --- | --- |
| `employee@example.com` | Employee |
| `manager@example.com` | Manager |
| `admin@example.com` | Admin |

### 4. Start backend and frontend

In two terminals:

```bash
# Terminal 1 - server
cd server
npm run dev

# Terminal 2 - client
cd client
npm run dev
```

The client runs on `http://localhost:5173` and the API on `http://localhost:5001`.

### 5. Tests and checks

```bash
# Server: integration tests against a disposable database whose name ends in "_test"
cd server
npm run typecheck
TEST_DATABASE_URL=postgresql://postgres:password@localhost:5432/expense_test npm test

# Client
cd client
npm run lint
npm test
npm run build
```

Two more run in a browser and need `npx playwright install chromium` once:

```bash
cd client
npm run test:storybook

# From sign-up to an approved expense, against the production build.
# E2E_CHANNEL=chrome uses an installed Chrome instead.
TEST_DATABASE_URL=postgresql://postgres:password@localhost:5432/e2e_test npm run test:e2e
```

GitHub Actions runs all of these on each pull request.

---

## API

Errors have the shape `{ errorCode, message, details? }`. Routes that are not public need `Authorization: Bearer <token>`.

Lists marked "paged" take `limit` (1 to 100, default 20) and `cursor`, and return `{ items, nextCursor }`. Pass `nextCursor` as `cursor` to get the next page; it is `null` on the last one.

| Route | Who | Purpose |
| --- | --- | --- |
| `GET /health` | Public | Checks the database connection |
| `POST /auth/login` | Public | Returns `{ token, user }` |
| `GET /auth/options` | Public | Whether the server sends email |
| `POST /auth/register` | Public | Creates a company and its first Admin, or emails a link that does (202) |
| `POST /auth/complete-registration` | Public | Creates the account behind that link |
| `POST /auth/accept-invite` | Public | Creates an invited user's account |
| `POST /auth/forgot-password` | Public | Emails a reset link; always 202 |
| `POST /auth/reset-password` | Public | Sets a new password through that link |
| `GET /auth/me` | Any user | Current user |
| `POST /auth/change-password` | Any user | Changes the password and returns a new session |
| `GET /expenses` | Any user | Own expenses; all submitted ones for Admins. Paged, optional `state` |
| `GET /expenses/summary` | Any user | Counts per state and totals per currency |
| `POST /expenses` | Employee, Manager | Creates a draft |
| `GET /expenses/:id` | Owner, approvers | Expense with its approval history and what you may do |
| `PATCH /expenses/:id` | Owner | Edits a draft |
| `DELETE /expenses/:id` | Owner | Deletes a draft |
| `POST /expenses/:id/submit` | Owner | Starts the approval flow |
| `POST /expenses/:id/withdraw` | Owner | Takes it out of review, back to a draft |
| `GET /approvals/pending` | Manager, Admin | Expenses waiting for your decision. Paged, optional search `q` |
| `POST /approvals/:expenseId/act` | Manager, Admin | Takes `stepId` (the active step you reviewed), `action` (`APPROVE` or `REJECT`) and `comment` |
| `PATCH /company` | Admin | Renames the company |
| `GET /company/audit-log` | Admin | Who did what, newest first. Paged |
| `GET /users` | Admin | Lists the company's users |
| `PATCH /users/:id` | Admin | Changes `role` or `active` |
| `GET /users/invites` | Admin | Lists open invitations |
| `POST /users/invites` | Admin | Creates or replaces an invitation |
| `DELETE /users/invites/:id` | Admin | Cancels an invitation |

---

## Vercel Build Settings

**Client (frontend)** — Root: `client` • Build: `npm run build` • Output: `dist`

**Server (backend)** — Root: `server` • Build: `npm run build` • Output: `dist`

Set `DATABASE_URL`, `JWT_SECRET` and `NODE_ENV=production` in the server project’s environment variables, plus `SMTP_URL`, `EMAIL_FROM` and `APP_URL` for email. Set `VITE_API_URL` in the client project if the API is on a different domain.

Run `npm run migrate:deploy` against the production database **before** deploying a server version that adds migrations.

The migrations dated `20261225` are an exception: the previous server version writes incomplete data on the new schema. Back up the database, stop the old server, migrate, then start the new server and client together. Check first that no old amount is out of range or would be rounded:

```sql
SELECT id, amount, currency FROM "Expense" WHERE amount >= 1e15 OR amount <> round(amount, 3);
```

---

## Docker (optional)

```bash
cp .env.example .env   # then set JWT_SECRET and a POSTGRES_PASSWORD of your own
```

- **Dev:** `docker compose -f docker-compose.dev.yml up -d` — Postgres + hot-reload server and client on `http://localhost:5173`; migrations applied on start.
- **Prod-like:** `docker compose up -d --build` — Built images; React served via nginx on `http://localhost:4173`; `/api` proxied to Node.

Add the demo users to the prod-like setup with `docker compose exec server npm run seed`.
