import { Router } from "express";
import * as expensesController from "../controllers/expense.controller.js";
import { validate } from "../middlewares/validate.js";
import { requireAnyRole } from "../middlewares/auth.middleware.js";
import { createExpenseSchema, updateExpenseSchema } from "../schemas/expense.schema.js";

const router = Router();

// List all expenses
router.get("/", expensesController.getExpenses);

// Get specific expense
router.get("/:id", expensesController.getExpenseById);

// Create expense
router.post(
    "/",
    requireAnyRole(["EMPLOYEE", "MANAGER"]),
    validate(createExpenseSchema),
    expensesController.createExpense
);

// Edit or delete a draft (owner only, enforced by the service)
router.patch("/:id", validate(updateExpenseSchema), expensesController.updateExpense);
router.delete("/:id", expensesController.deleteExpense);

// Submit expense
router.post(
    "/:id/submit",
    requireAnyRole(["EMPLOYEE", "MANAGER"]),
    expensesController.submitExpense
);

export default router;
