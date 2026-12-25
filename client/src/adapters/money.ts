/** Currencies offered in the expense form. The API accepts any ISO 4217 code. */
export const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'INR'];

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

/**
 * Totals per currency, largest first. Amounts in different currencies are never
 * added together, because the app has no exchange rates.
 */
export function sumByCurrency(items: { amountRaw: number; currency: string }[]): string[] {
    const totals = new Map<string, number>();
    for (const { amountRaw, currency } of items) {
        totals.set(currency, (totals.get(currency) ?? 0) + amountRaw);
    }
    return [...totals]
        .sort(([, a], [, b]) => b - a)
        .map(([currency, total]) => formatMoney(total, currency));
}
