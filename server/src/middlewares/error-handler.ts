// server/src/middlewares/error-handler.ts

import { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";

import { AppError } from "../errors/app-error.js";
import { ERROR_CODE } from "../errors/error-codes.js";
import { formatZodError } from "../errors/format-zod-error.js";
import { HTTP_STATUS } from "../constants/http-status.js";

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
) {
  // Zod validation error
  if (err instanceof ZodError) {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      errorCode: ERROR_CODE.VALIDATION_ERROR,
      message: "Validation failed",
      details: formatZodError(err),
    });
  }

  // Known operational error
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      errorCode: err.errorCode,
      message: err.message,
    });
  }

  // Client errors raised by Express itself (malformed JSON, body too large)
  if (isHttpClientError(err)) {
    return res.status(err.status).json({
      errorCode: ERROR_CODE.BAD_REQUEST,
      message: err.message,
    });
  }

  // Unknown / programming error
  req.log.error({ err }, "Unhandled error");

  return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
    errorCode: ERROR_CODE.INTERNAL_SERVER_ERROR,
    message: "Something went wrong",
    requestId: req.id, // Finds the log entry that belongs to this response
  });
}

function isHttpClientError(err: unknown): err is Error & { status: number } {
  return (
    err instanceof Error &&
    "status" in err &&
    typeof err.status === "number" &&
    err.status >= 400 &&
    err.status < 500
  );
}
