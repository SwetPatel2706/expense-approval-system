import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '../api/http';
import type { Page } from '../types';

export interface PagedData<T> {
    /** Null until the first page of the current list has loaded. */
    items: T[] | null;
    hasMore: boolean;
    loadingMore: boolean;
    /** The latest failure. Items that were loaded earlier are kept. */
    error: string | null;
    loadMore: () => Promise<void>;
    /** Starts again from the first page. */
    reload: () => Promise<void>;
}

/**
 * Loads a list page by page. `load` must be stable (wrapped in useCallback);
 * a new `load`, e.g. for another filter, starts a new list.
 */
export function usePagedData<T>(load: (cursor?: string) => Promise<Page<T>>): PagedData<T> {
    const [state, setState] = useState<{ load: typeof load; page: Page<T> | null; error: string | null }>();
    const [loadingMore, setLoadingMore] = useState(false);
    const latestRequest = useRef(0);
    const latestLoad = useRef(load);

    const request = useCallback(
        async (cursor?: string) => {
            // A reload after an action may come from before the filter was changed.
            // It must refresh the list that is on screen now.
            const load = latestLoad.current;
            const id = ++latestRequest.current;
            setLoadingMore(cursor !== undefined);
            try {
                const next = await load(cursor);
                if (id !== latestRequest.current) return;
                setState((prev) => {
                    const earlier = cursor !== undefined && prev?.load === load ? (prev.page?.items ?? []) : [];
                    return { load, page: { ...next, items: [...earlier, ...next.items] }, error: null };
                });
            } catch (err) {
                if (id !== latestRequest.current) return;
                const error = getErrorMessage(err, 'Something went wrong while loading.');
                setState((prev) => ({ load, page: prev?.load === load ? prev.page : null, error }));
            }
            setLoadingMore(false);
        },
        [],
    );

    useEffect(() => {
        latestLoad.current = load;
        const requests = latestRequest;
        // The state updates happen after the request, not during the effect
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void request();
        return () => {
            requests.current++;
        };
    }, [load, request]);

    // Results of the previous filter are not shown under the new one
    const current = state?.load === load ? state : undefined;
    const nextCursor = current?.page?.nextCursor ?? null;

    return {
        items: current?.page?.items ?? null,
        hasMore: nextCursor !== null,
        loadingMore,
        error: current?.error ?? null,
        loadMore: async () => {
            if (nextCursor !== null && !loadingMore) await request(nextCursor);
        },
        reload: () => request(),
    };
}
