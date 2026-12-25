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
- Submit expenses for approval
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

---

## Expense Lifecycle

**Draft → Submitted (In Review) → Approved / Rejected**

| State      | Description |
|-----------|-------------|
| **Draft** | Editable and deletable; visible only to the creator. |
| **In Review** | Submitted; locked from editing; moves through Manager then Admin. |
| **Approved / Rejected** | Final state; stored for audit and reporting. |

Approval order: **Manager** (step 1) → **Admin** (step 2). Both must approve for an expense to be fully approved; any rejection ends the flow. A Manager's own expense skips step 1 and goes straight to an Admin.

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
- Failed logins are rate limited per account and per IP address. Counters are kept in memory, so each server instance has its own.
- The session token is kept in `sessionStorage`. It survives a page reload and ends when the tab closes or after `JWT_EXPIRES_IN` (8 hours by default).

### How people get an account

- **Sign up** (`/register`) creates a new, empty company with you as its Admin.
- **Invitation**: an Admin creates a single-use link under _User Management_ and sends it to the person. Links expire after 7 days. The app does not send email.

Not implemented yet: password reset, receipt uploads, social sign-in, and pagination of long lists.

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
- **client**: nothing to set locally. The Vite dev server proxies `/api` to `http://localhost:5001`. Set `VITE_API_URL` only when the API is on another origin.
- **Root `.env`** is only used by Docker Compose, see below.

All `.env` files are gitignored. Use Vercel (or your host) Environment Variables for production; do not put real secrets in the repo.

### 3. Database migration & seed (server)

From the `server` directory:

```bash
npm run migrate:deploy
npm run seed
```

The seed creates three demo users in one company, all with the password `password123`. Do not seed a production database.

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

`npm run test:storybook` in `client` also runs the Storybook stories in a browser (needs `npx playwright install chromium`). GitHub Actions runs everything else on each pull request.

---

## API

Errors have the shape `{ errorCode, message, details? }`. Routes that are not public need `Authorization: Bearer <token>`.

| Route | Who | Purpose |
| --- | --- | --- |
| `GET /health` | Public | Checks the database connection |
| `POST /auth/login` | Public | Returns `{ token, user }` |
| `POST /auth/register` | Public | Creates a company and its first Admin |
| `POST /auth/accept-invite` | Public | Creates an invited user's account |
| `GET /auth/me` | Any user | Current user |
| `GET /expenses` | Any user | Own expenses; all submitted ones for Admins |
| `POST /expenses` | Employee, Manager | Creates a draft |
| `GET /expenses/:id` | Owner, approvers | Expense with its approval history |
| `PATCH /expenses/:id` | Owner | Edits a draft |
| `DELETE /expenses/:id` | Owner | Deletes a draft |
| `POST /expenses/:id/submit` | Owner | Starts the approval flow |
| `GET /approvals/pending` | Manager, Admin | Expenses waiting for your decision |
| `POST /approvals/:expenseId/act` | Manager, Admin | Takes `action` (`APPROVE` or `REJECT`) and `comment` |
| `GET /users` | Admin | Lists the company's users |
| `PATCH /users/:id` | Admin | Changes `role` or `active` |
| `GET /users/invites` | Admin | Lists open invitations |
| `POST /users/invites` | Admin | Creates or replaces an invitation |
| `DELETE /users/invites/:id` | Admin | Cancels an invitation |

---

## Vercel Build Settings

**Client (frontend)** — Root: `client` • Build: `npm run build` • Output: `dist`

**Server (backend)** — Root: `server` • Build: `npm run build` • Output: `dist`

Set `DATABASE_URL`, `JWT_SECRET` and `NODE_ENV=production` in the server project’s environment variables. Set `VITE_API_URL` in the client project if the API is on a different domain.

Run `npm run migrate:deploy` against the production database **before** deploying a server version that adds migrations.

---

## Docker (optional)

```bash
cp .env.example .env   # then set JWT_SECRET
```

- **Dev:** `docker compose -f docker-compose.dev.yml up -d` — Postgres + hot-reload server and client on `http://localhost:5173`; migrations applied on start.
- **Prod-like:** `docker compose up -d --build` — Built images; React served via nginx on `http://localhost:4173`; `/api` proxied to Node.

Add the demo users to the prod-like setup with `docker compose exec server npm run seed`.
