// server/prisma/seed.js
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const BCRYPT_ROUNDS = 10;

async function main() {
  // Hash the shared demo password once
  const passwordHash = await bcrypt.hash('password123', BCRYPT_ROUNDS);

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
