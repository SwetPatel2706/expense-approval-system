/** Currencies offered in the expense form. The API accepts any ISO 4217 code. */
export const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'INR', 'JPY'];

/** Decimal places a currency uses: 2 for USD, 0 for JPY. */
export function getCurrencyDecimals(currency: string): number {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
}

/** Formats an amount, e.g. "$1,500.00". Never throws on an unknown currency. */
export function formatMoney(amount: number, currency: string): string {
    try {
        return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
    } catch {
        return `${currency} ${amount.toFixed(2)}`;
    }
}

export function getCurrencySymbol(currency: string): string {
    return (
        new Intl.NumberFormat('en-US', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' })
            .formatToParts(0)
            .find((part) => part.type === 'currency')?.value ?? currency
    );
}
