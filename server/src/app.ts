// server/src/app.ts
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { httpConfig } from "./config/http.config.js";
import { HTTP_STATUS } from "./constants/http-status.js";
import prisma from "./db.js";
import { AppError } from "./errors/app-error.js";
import { ERROR_CODE } from "./errors/error-codes.js";
import authRoutes from "./routes/auth.routes.js";
import expenseRoutes from "./routes/expenses.routes.js";
import approvalRoutes from "./routes/approvals.routes.js";
import companyRoutes from "./routes/company.routes.js";
import userRoutes from "./routes/users.routes.js";
import { errorHandler } from "./middlewares/error-handler.js";
import { requestLogger } from "./middlewares/request-logger.js";
import { authMiddleware } from "./middlewares/auth.middleware.js";

const app = express();

app.set("trust proxy", httpConfig.trustProxy);

app.use(requestLogger);
app.use(helmet());
app.use((_req, res, next) => {
  // Responses hold personal and financial data, so browsers and proxies must not keep them
  res.set("Cache-Control", "no-store");
  next();
});
app.use(cors(httpConfig.cors));
app.use(express.json({ limit: httpConfig.bodyLimit }));

// Public routes (no auth required)
app.get("/", (_req, res) => {
  res.send("Welcome to the Expense Approval System API");
});
app.get("/health", async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`; // Fails with a 500 when the database is down
  res.json({ status: "ok" });
});
app.use("/auth", authRoutes);

// Protected routes — JWT required
app.use("/expenses", authMiddleware, expenseRoutes);
app.use("/approvals", authMiddleware, approvalRoutes);
app.use("/company", authMiddleware, companyRoutes);
app.use("/users", authMiddleware, userRoutes);

app.use((_req, _res) => {
  throw new AppError("Route not found", HTTP_STATUS.NOT_FOUND, ERROR_CODE.RESOURCE_NOT_FOUND);
});

app.use(errorHandler);

export default app;
