import './InlineError.css';

interface InlineErrorProps {
    message: string;
    onRetry?: () => void;
}

/** Shown next to content that is still usable, e.g. a list that could not be refreshed. */
export const InlineError = ({ message, onRetry }: InlineErrorProps) => (
    <div className="inline-error" role="alert">
        <span>{message}</span>
        {onRetry && (
            <button type="button" className="btn btn--secondary" onClick={onRetry}>Try again</button>
        )}
    </div>
);
