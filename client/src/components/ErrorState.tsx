import { EmptyState } from './EmptyState';

interface ErrorStateProps {
    message: string;
    onRetry: () => void;
}

/** Shown in place of content that failed to load. */
export const ErrorState = ({ message, onRetry }: ErrorStateProps) => (
    <EmptyState
        title="Couldn't load this page"
        description={message}
        icon="error"
        action={
            <button type="button" className="btn btn--primary" onClick={onRetry}>
                Try again
            </button>
        }
    />
);
