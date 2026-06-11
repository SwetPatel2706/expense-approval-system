// server/src/app.ts
import express from 'express';
import cors from 'cors';
import { httpConfig } from './config/http.config.js';
import prisma from './db.js';
import authRoutes from './routes/auth.routes.js';
import expenseRoutes from './routes/expenses.routes.js';
import approvalRoutes from './routes/approvals.routes.js';
import { errorHandler } from './middlewares/error-handler.js';
import { authMiddleware } from './middlewares/auth.middleware.js';

const app = express();

app.use(cors(httpConfig.cors));
app.use(express.json({ limit: httpConfig.bodyLimit }));

// Public routes (no auth required)
app.get('/health', async (req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ status: 'ok' });
});
app.use('/auth', authRoutes);

// Protected routes — JWT required from here on
app.use(authMiddleware);
app.use('/expenses', expenseRoutes);
app.use('/approvals', approvalRoutes);

app.use(errorHandler);

export default app;
