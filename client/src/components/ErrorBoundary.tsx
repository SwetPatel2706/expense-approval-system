import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ErrorState } from './ErrorState';

interface ErrorBoundaryProps {
    children: ReactNode;
    /** A change, e.g. of the URL, gives the content another chance */
    resetKey?: string;
}

/** Shows a message instead of a blank page when a component crashes. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, { failed: boolean }> {
    state = { failed: false };

    static getDerivedStateFromError() {
        return { failed: true };
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        console.error('A component crashed', error, info.componentStack);
    }

    componentDidUpdate(previous: ErrorBoundaryProps) {
        if (this.state.failed && previous.resetKey !== this.props.resetKey) this.setState({ failed: false });
    }

    render() {
        if (!this.state.failed) return this.props.children;
        return (
            <ErrorState
                message="Something went wrong on this page. Reload it to try again."
                onRetry={() => window.location.reload()}
            />
        );
    }
}
