import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router-dom';
import { fn } from 'storybook/test';
import type { ExpenseViewModel } from '../adapters/expense.adapter';
import { ExpenseCard } from '../components/ExpenseCard';
import '../index.css';

const expense: ExpenseViewModel = {
    id: 'e1',
    amountFormatted: '$1,250.00',
    amountRaw: 1250,
    currency: 'USD',
    category: 'Travel',
    approvalState: 'IN_REVIEW',
    ownerId: 'u1',
    submitterLabel: 'Emma Employee',
    submitterInitials: 'EE',
    createdAtLabel: '2/24/2026',
    submittedAtLabel: '2/24/2026',
    isDraft: false,
    approvalSteps: [],
};

/** One row of the expenses list. */
const meta = {
    title: 'Components/ExpenseCard',
    component: ExpenseCard,
    decorators: [(Story) => <MemoryRouter><Story /></MemoryRouter>],
    parameters: { layout: 'padded' },
    tags: ['autodocs'],
    args: { expense },
} satisfies Meta<typeof ExpenseCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const InReview: Story = {};

export const Draft: Story = {
    args: { expense: { ...expense, approvalState: 'DRAFT', isDraft: true }, onSubmit: fn() },
};

export const Approved: Story = { args: { expense: { ...expense, approvalState: 'APPROVED' } } };

export const RejectedAsSeenByAnAdmin: Story = {
    args: { expense: { ...expense, approvalState: 'REJECTED' }, showSubmitter: true },
};
