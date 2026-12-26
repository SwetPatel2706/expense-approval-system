// server/src/services/money.ts

import { HTTP_STATUS } from "../constants/http-status.js";
import { AppError } from "../errors/app-error.js";
import { ERROR_CODE } from "../errors/error-codes.js";

const CURRENCIES = new Set(Intl.supportedValuesOf("currency"));

export const isCurrency = (code: string): boolean => CURRENCIES.has(code);

/** Decimal places a currency uses: 2 for USD, 0 for JPY, 3 for KWD. */
function getDecimals(currency: string): number {
  const format = new Intl.NumberFormat("en", { style: "currency", currency });
  return format.resolvedOptions().maximumFractionDigits ?? 2;
}

export function assertAmountFitsCurrency(amount: number, currency: string): void {
  const decimals = getDecimals(currency);
  if (Number(amount.toFixed(decimals)) !== amount) {
    throw new AppError(
      decimals === 0
        ? `${currency} amounts can't have decimals`
        : `${currency} amounts can have at most ${decimals} decimal places`,
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODE.VALIDATION_ERROR
    );
  }
}
