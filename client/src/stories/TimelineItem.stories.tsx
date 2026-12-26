import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ApprovalStepViewModel } from '../adapters/expense.adapter';
import { ApprovalStepItem } from '../components/TimelineItem';
import '../index.css';

const step: ApprovalStepViewModel = {
    id: 's1',
    stepOrder: 1,
    approverRole: 'MANAGER',
    status: 'PENDING',
    isActive: false,
    isSuperseded: false,
    actions: [],
};

const decided = (action: 'APPROVE' | 'REJECT', comment?: string): ApprovalStepViewModel => ({
    ...step,
    status: action === 'APPROVE' ? 'APPROVED' : 'REJECTED',
    actions: [{ id: 'a1', action, comment, actorLabel: 'Mark Manager', createdAtLabel: '2/22/2026' }],
});

/** One approval step in the timeline of an expense. */
const meta = {
    title: 'Components/ApprovalStepItem',
    component: ApprovalStepItem,
    parameters: { layout: 'padded' },
    tags: ['autodocs'],
    args: { step, flowRejected: false },
} satisfies Meta<typeof ApprovalStepItem>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Active: Story = { args: { step: { ...step, isActive: true } } };
export const Waiting: Story = {};
export const Approved: Story = { args: { step: decided('APPROVE', 'Looks good.') } };
export const Rejected: Story = { args: { step: decided('REJECT', 'Over budget.') } };
export const Skipped: Story = { args: { step: { ...step, status: 'SKIPPED' } } };
export const BeforeWithdrawal: Story = { args: { step: { ...decided('APPROVE'), isSuperseded: true } } };
