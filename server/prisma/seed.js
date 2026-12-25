// server/prisma/seed.js
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]', 'db'];

// Seeding creates accounts with a published password and resets the passwords of
// existing demo users, so a remote database needs an explicit opt-in.
function assertSafeToSeed() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const { hostname } = new URL(url);
  if (!LOCAL_HOSTS.includes(hostname) && process.env.ALLOW_REMOTE_SEED !== 'yes') {
    throw new Error(
      `Refusing to seed the remote database at ${hostname}. ` +
        'Set ALLOW_REMOTE_SEED=yes if it really is a disposable one.'
    );
  }
}

const prisma = new PrismaClient();

const BCRYPT_ROUNDS = 10;

async function main() {
  assertSafeToSeed();

  // Hash the shared demo password once
  const passwordHash = await bcrypt.hash('password123', BCRYPT_ROUNDS);

  await prisma.company.upsert({
    where: { id: 'company-0001' },
    update: {},
    create: { id: 'company-0001', name: 'Demo Company' },
  });

  // -----------------------------
  // Seed Users (idempotent)
  // -----------------------------
  await prisma.user.upsert({
    where: { id: 'user-1' },
    update: { passwordHash },
    create: {
      id: 'user-1',
      email: 'employee@example.com',
      firstName: 'Emma',
      lastName: 'Employee',
      passwordHash,
      role: 'EMPLOYEE',
      companyId: 'company-0001',
      createdBy: 'system',
      updatedBy: 'system',
    },
  });

  await prisma.user.upsert({
    where: { id: 'user-2' },
    update: { passwordHash },
    create: {
      id: 'user-2',
      email: 'manager@example.com',
      firstName: 'Mark',
      lastName: 'Manager',
      passwordHash,
      role: 'MANAGER',
      companyId: 'company-0001',
      createdBy: 'system',
      updatedBy: 'system',
    },
  });

  await prisma.user.upsert({
    where: { id: 'user-3' },
    update: { passwordHash },
    create: {
      id: 'user-3',
      email: 'admin@example.com',
      firstName: 'Alice',
      lastName: 'Admin',
      passwordHash,
      role: 'ADMIN',
      companyId: 'company-0001',
      createdBy: 'system',
      updatedBy: 'system',
    },
  });

  // -----------------------------
  // Seed Expenses
  // -----------------------------
  await prisma.expense.upsert({
    where: { id: 'expense-1' },
    update: {},
    create: {
      id: 'expense-1',
      amount: 1200.5,
      currency: 'USD',
      category: 'TRAVEL',
      status: 'PENDING',
      userId: 'user-1',
      companyId: 'company-0001',
      createdBy: 'user-1',
      updatedBy: 'user-1',
    },
  });

  await prisma.expense.upsert({
    where: { id: 'expense-2' },
    update: {},
    create: {
      id: 'expense-2',
      amount: 300.0,
      currency: 'USD',
      category: 'MEALS',
      status: 'PENDING',
      userId: 'user-1',
      companyId: 'company-0001',
      createdBy: 'user-1',
      updatedBy: 'user-1',
    },
  });

  await prisma.expense.upsert({
    where: { id: 'expense-3' },
    update: {},
    create: {
      id: 'expense-3',
      amount: 4500.0,
      currency: 'INR',
      category: 'EQUIPMENT',
      status: 'PENDING',
      userId: 'user-1',
      companyId: 'company-0001',
      createdBy: 'user-1',
      updatedBy: 'user-1',
    },
  });

  console.log('✅ Database seeded successfully');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
