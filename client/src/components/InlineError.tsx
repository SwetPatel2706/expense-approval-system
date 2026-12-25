import './InlineError.css';

interface InlineErrorProps {
    message: string;
    onRetry: () => void;
}

/** Shown next to content that is still usable but could not be refreshed or extended. */
export const InlineError = ({ message, onRetry }: InlineErrorProps) => (
    <div className="inline-error" role="alert">
        <span>{message}</span>
        <button type="button" className="btn btn--secondary" onClick={onRetry}>Try again</button>
    </div>
);
