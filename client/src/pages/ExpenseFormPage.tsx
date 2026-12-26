import { useCallback, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { expenseApi } from '../api/expense.api';
import type { ExpensePayload } from '../api/expense.api';
import { getErrorMessage } from '../api/http';
import { toExpenseDetailViewModel } from '../adapters/expense.adapter';
import { CURRENCIES, getCurrencyDecimals, getCurrencySymbol } from '../adapters/money';
import { ErrorState } from '../components/ErrorState';
import { Loader } from '../components/Loader';
import { useAsyncData } from '../hooks/useAsyncData';
import { useToastStore } from '../store/useToastStore';
import './ExpenseFormPage.css';

const CATEGORIES = ['Travel', 'Meals', 'Software', 'Hardware', 'Office', 'Training'];
const MAX_AMOUNT = 999_999_999.99;

/** Serves both /expenses/new and /expenses/:id/edit. */
export default function ExpenseFormPage() {
    const { id } = useParams<{ id: string }>();
    return id ? <EditExpense key={id} id={id} /> : <ExpenseForm />;
}

function EditExpense({ id }: { id: string }) {
    const load = useCallback(async () => toExpenseDetailViewModel(await expenseApi.getExpenseById(id)), [id]);
    const { data: expense, error, reload } = useAsyncData(load);

    if (!expense) return error ? <ErrorState message={error} onRetry={reload} /> : <Loader />;

    // Only your own drafts can be edited; the server enforces this too
    if (!expense.permissions.canEdit) {
        return <Navigate to={`/expenses/${id}`} replace />;
    }

    return (
        <ExpenseForm
            id={id}
            initial={{
                amount: expense.amountRaw,
                currency: expense.currency,
                category: expense.category,
            }}
        />
    );
}

function ExpenseForm({ id, initial }: { id?: string; initial?: ExpensePayload }) {
    const navigate = useNavigate();
    const addToast = useToastStore((s) => s.addToast);
    const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
    const [currency, setCurrency] = useState(initial?.currency ?? 'USD');
    const [category, setCategory] = useState(initial?.category ?? CATEGORIES[0]);
    const [amountError, setAmountError] = useState('');
    const [saving, setSaving] = useState(false);

    const cancelTo = id ? `/expenses/${id}` : '/expenses';

    // Keep a saved value selectable even if it isn't one of the standard options
    const currencies = [...new Set([...CURRENCIES, currency])];
    const categories = [...new Set([...CATEGORIES, category])];

    const validateAmount = (): string => {
        const value = Number(amount);
        if (!amount || !(value > 0)) return 'Amount must be greater than 0';
        if (value > MAX_AMOUNT) return 'Amount is too large';
        const decimals = getCurrencyDecimals(currency);
        if ((amount.split('.')[1] ?? '').length > decimals) {
            return decimals === 0
                ? `${currency} amounts can't have decimals`
                : `${currency} amounts can have at most ${decimals} decimal places`;
        }
        return '';
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const problem = validateAmount();
        setAmountError(problem);
        if (problem) return;

        setSaving(true);
        try {
            const payload = { amount: Number(amount), currency, category };
            const saved = id
                ? await expenseApi.updateExpense(id, payload)
                : await expenseApi.createExpense(payload);
            addToast(id ? 'Draft updated' : 'Draft created. Submit it when you are ready.', 'success');
            navigate(`/expenses/${saved.id}`, { replace: true });
        } catch (err) {
            addToast(getErrorMessage(err, 'Failed to save expense'), 'error');
            setSaving(false);
        }
    };

    return (
        <div className="create-expense-container">
            <header className="page-heading">
                <h2>{id ? 'Edit Draft' : 'New Expense'}</h2>
                <p>It stays a draft, visible only to you, until you submit it for approval</p>
            </header>

            <div className="form-card">
                <form onSubmit={handleSubmit} noValidate>
                    <div className="form-group">
                        <label className="form-label" htmlFor="expense-amount">Amount</label>
                        <div className="input-group">
                            <span className="currency-addon" aria-hidden="true">{getCurrencySymbol(currency)}</span>
                            <input
                                id="expense-amount"
                                type="number"
                                inputMode="decimal"
                                step="any"
                                min="0"
                                className="form-input input-with-addon"
                                placeholder="0.00"
                                value={amount}
                                onChange={(e) => setAmount(e.target.value)}
                                aria-invalid={Boolean(amountError)}
                                aria-describedby={amountError ? 'expense-amount-error' : undefined}
                            />
                        </div>
                        {amountError && <p className="error-msg" id="expense-amount-error">{amountError}</p>}
                    </div>

                    <div className="form-group">
                        <label className="form-label" htmlFor="expense-currency">Currency</label>
                        <select
                            id="expense-currency"
                            className="form-input"
                            value={currency}
                            onChange={(e) => setCurrency(e.target.value)}
                        >
                            {currencies.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                    </div>

                    <div className="form-group">
                        <label className="form-label" htmlFor="expense-category">Category</label>
                        <select
                            id="expense-category"
                            className="form-input"
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                        >
                            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                    </div>

                    <div className="form-actions">
                        <button type="button" className="btn-cancel" onClick={() => navigate(cancelTo)}>
                            Cancel
                        </button>
                        <button type="submit" className="btn-submit" disabled={saving}>
                            {saving ? 'Saving...' : 'Save draft'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
