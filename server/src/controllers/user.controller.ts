import type { Request, Response } from "express";
import { HTTP_STATUS } from "../constants/http-status.js";
import { asyncHandler } from "../middlewares/async-handler.js";
import type { CreateInviteBody, UpdateUserBody } from "../schemas/user.schema.js";
import * as userService from "../services/user.service.js";

/** GET /users */
export const getUsers = asyncHandler(async (req: Request, res: Response) => {
  res.status(HTTP_STATUS.OK).json(await userService.listUsers(req.auth));
});

/** PATCH /users/:id */
export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  const user = await userService.updateUser(
    req.params.id as string,
    req.body as UpdateUserBody,
    req.auth
  );
  res.status(HTTP_STATUS.OK).json(user);
});

/** GET /users/invites */
export const getInvites = asyncHandler(async (req: Request, res: Response) => {
  res.status(HTTP_STATUS.OK).json(await userService.listInvites(req.auth));
});

/** POST /users/invites — also used to resend, which issues a new link. */
export const createInvite = asyncHandler(async (req: Request, res: Response) => {
  const result = await userService.createInvite(req.body as CreateInviteBody, req.auth);
  res.status(HTTP_STATUS.CREATED).json(result);
});

/** DELETE /users/invites/:id */
export const cancelInvite = asyncHandler(async (req: Request, res: Response) => {
  await userService.cancelInvite(req.params.id as string, req.auth);
  res.sendStatus(HTTP_STATUS.NO_CONTENT);
});
