import { Router } from "express";
import * as usersController from "../controllers/user.controller.js";
import { requireAnyRole } from "../middlewares/auth.middleware.js";
import { inviteLimiter, requestEmailLimiter } from "../middlewares/rate-limit.js";
import { validate } from "../middlewares/validate.js";
import { createInviteSchema, updateUserSchema } from "../schemas/user.schema.js";

const router = Router();

// Everything here is admin-only and scoped to the admin's company
router.use(requireAnyRole(["ADMIN"]));

router.get("/", usersController.getUsers);

router.get("/invites", usersController.getInvites);
router.post(
  "/invites",
  inviteLimiter,
  validate(createInviteSchema),
  requestEmailLimiter,
  usersController.createInvite
);
router.delete("/invites/:id", usersController.cancelInvite);

router.patch("/:id", validate(updateUserSchema), usersController.updateUser);

export default router;
