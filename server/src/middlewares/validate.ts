// server/src/middlewares/validate.ts

import type { ZodType } from "zod";
import type { Request, Response, NextFunction } from "express";

export const validate =
  (schema: ZodType) =>
  (req: Request, _res: Response, next: NextFunction) => {
    // Keep the parsed value so trims, casing and defaults reach the handler and
    // unknown keys are dropped. Throws ZodError on invalid input.
    req.body = schema.parse(req.body);
    next();
  };
