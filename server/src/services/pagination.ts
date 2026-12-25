// server/src/services/pagination.ts
//
// Pages are addressed by the last row seen (date + id) rather than by an offset.
// That stays fast on long lists, and rows added or removed in the meantime
// don't cause repeats or gaps.

import { HTTP_STATUS } from "../constants/http-status.js";
import { AppError } from "../errors/app-error.js";
import { ERROR_CODE } from "../errors/error-codes.js";

export interface Page<T> {
  items: T[];
  /** Pass as `cursor` to get the next page. Null on the last page. */
  nextCursor: string | null;
}

export interface Position {
  date: Date;
  id: string;
}

export function encodeCursor({ date, id }: Position): string {
  return Buffer.from(`${date.toISOString()}|${id}`).toString("base64url");
}

export function decodeCursor(cursor: string): Position {
  const [iso, id] = Buffer.from(cursor, "base64url").toString().split("|");
  const date = new Date(iso);
  if (!id || Number.isNaN(date.getTime())) {
    throw new AppError("Invalid cursor", HTTP_STATUS.BAD_REQUEST, ERROR_CODE.VALIDATION_ERROR);
  }
  return { date, id };
}

/** Builds a page from a query that fetched one row more than `limit`. */
export function toPage<T extends { id: string }>(
  rows: T[],
  limit: number,
  getDate: (row: T) => Date
): Page<T> {
  const items = rows.slice(0, limit);
  const last = items.at(-1);
  return {
    items,
    nextCursor: rows.length > limit && last ? encodeCursor({ date: getDate(last), id: last.id }) : null,
  };
}
