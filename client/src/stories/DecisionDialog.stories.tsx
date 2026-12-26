import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, screen, userEvent } from 'storybook/test';
import { DecisionDialog } from '../components/DecisionDialog';
import '../index.css';

/** The dialog an approver confirms a decision in. */
const meta = {
    title: 'Components/DecisionDialog',
    component: DecisionDialog,
    parameters: { layout: 'fullscreen' },
    tags: ['autodocs'],
    args: {
        amount: '$1,250.00',
        submitter: 'Emma Employee',
        loading: false,
        error: null,
        onConfirm: fn(),
        onClose: fn(),
    },
} satisfies Meta<typeof DecisionDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Approve: Story = {
    args: { action: 'APPROVE' },
    play: async ({ args }) => {
        await userEvent.click(screen.getByRole('button', { name: 'Confirm Approval' }));
        await expect(args.onConfirm).toHaveBeenCalledWith('');
    },
};

export const Reject: Story = {
    args: { action: 'REJECT' },
    play: async ({ args }) => {
        const confirm = screen.getByRole('button', { name: 'Confirm Rejection' });
        await expect(confirm).toBeDisabled();
        await userEvent.type(screen.getByLabelText('Rejection reason'), 'No receipt');
        await userEvent.click(confirm);
        await expect(args.onConfirm).toHaveBeenCalledWith('No receipt');
    },
};

export const Failed: Story = {
    args: { action: 'APPROVE', error: 'Unable to reach the server. Please try again.' },
};
