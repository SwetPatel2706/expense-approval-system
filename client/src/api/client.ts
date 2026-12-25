import { useAuthStore } from '../store/useAuthStore';
import { ApiError, publicFetch } from './http';

/** Calls an endpoint as the signed-in user. A 401 ends the session. */
export async function fetchClient<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const { token } = useAuthStore.getState();
    const headers = new Headers(options.headers);
    if (token) headers.set('Authorization', `Bearer ${token}`);

    try {
        return await publicFetch<T>(endpoint, { ...options, headers });
    } catch (err) {
        // Ignore a late 401 that belongs to a previous session.
        if (err instanceof ApiError && err.status === 401 && useAuthStore.getState().token === token) {
            useAuthStore.getState().logout();
        }
        throw err;
    }
}
