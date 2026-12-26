/** Any failed API call. `status` is 0 when the server could not be reached. */
export class ApiError extends Error {
    readonly status: number;
    readonly errorCode: string;

    constructor(message: string, status: number, errorCode: string) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.errorCode = errorCode;
    }
}

interface ErrorBody {
    message?: string;
    errorCode?: string;
    details?: { message: string }[];
}

// Without VITE_API_URL, requests go to /api on the same origin, which the Vite
// dev server and nginx proxy to the backend. The prefix keeps API calls apart
// from page URLs such as /expenses.
const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

/** Calls an endpoint that needs no sign-in. */
export async function publicFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const headers = new Headers(options.headers);
    if (options.body) headers.set('Content-Type', 'application/json');

    let response: Response;
    try {
        response = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
    } catch {
        throw new ApiError('Unable to reach the server. Please try again.', 0, 'NETWORK_ERROR');
    }

    if (response.status === 204) return undefined as T;

    const isJson = response.headers.get('Content-Type')?.includes('application/json') ?? false;

    if (!response.ok) {
        const body: ErrorBody = isJson ? await response.json() : {};
        throw new ApiError(
            // Validation errors carry the useful message in `details`.
            body.details?.[0]?.message ?? body.message ?? `Request failed (HTTP ${response.status})`,
            response.status,
            body.errorCode ?? 'HTTP_ERROR',
        );
    }

    if (!isJson) {
        throw new ApiError('Unexpected response from the server.', response.status, 'INVALID_RESPONSE');
    }

    return (await response.json()) as T;
}

/** Builds "?a=1&b=2", leaving out empty values. */
export function toQuery(params: Record<string, string | number | undefined>): string {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== '') query.set(key, String(value));
    }
    return query.size > 0 ? `?${query}` : '';
}

export function getErrorMessage(err: unknown, fallback: string): string {
    return err instanceof ApiError ? err.message : fallback;
}
