import { Router } from "express";
import { HTTP_STATUS } from "../constants/http-status.js";
import { asyncHandler } from "../middlewares/async-handler.js";
import { requireAnyRole } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.js";
import { updateCompanySchema } from "../schemas/company.schema.js";
import { renameCompany } from "../services/company.service.js";

const router = Router();

router.patch(
  "/",
  requireAnyRole(["ADMIN"]),
  validate(updateCompanySchema),
  asyncHandler(async (req, res) => {
    res.status(HTTP_STATUS.OK).json(await renameCompany(req.body, req.auth));
  })
);

export default router;
