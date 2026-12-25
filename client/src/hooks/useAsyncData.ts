import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '../api/http';

export interface AsyncData<T> {
    /** Null until the first successful load; kept while reloading. */
    data: T | null;
    error: string | null;
    loading: boolean;
    reload: () => Promise<void>;
}

/**
 * Loads data on mount and whenever `load` changes, so `load` must be stable
 * (module-level or wrapped in useCallback). Results that arrive after a newer
 * request, or after unmounting, are ignored.
 */
export function useAsyncData<T>(load: () => Promise<T>): AsyncData<T> {
    const [data, setData] = useState<T | null>(null);
    const [error, setError] = useState<string | null>(null);
    const latestRequest = useRef(0);

    const reload = useCallback(() => {
        const request = ++latestRequest.current;
        const isLatest = () => request === latestRequest.current;

        return load().then(
            (result) => {
                if (!isLatest()) return;
                setData(result);
                setError(null);
            },
            (err: unknown) => {
                if (isLatest()) setError(getErrorMessage(err, 'Something went wrong while loading.'));
            },
        );
    }, [load]);

    useEffect(() => {
        const requests = latestRequest;
        void reload();
        return () => {
            requests.current++;
        };
    }, [reload]);

    return { data, error, loading: data === null && error === null, reload };
}
