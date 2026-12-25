import { Router } from "express";
import * as expensesController from "../controllers/expense.controller.js";
import { validate } from "../middlewares/validate.js";
import { requireAnyRole } from "../middlewares/auth.middleware.js";
import { createExpenseSchema, updateExpenseSchema } from "../schemas/expense.schema.js";

const router = Router();

router.get("/", expensesController.getExpenses);
router.get("/summary", expensesController.getExpenseSummary);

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

// Send your own draft for approval, or take it back while it is in review
router.post("/:id/submit", expensesController.submitExpense);
router.post("/:id/withdraw", expensesController.withdrawExpense);

export default router;
