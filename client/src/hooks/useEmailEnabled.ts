import { authApi } from '../api/auth.api';
import { useAsyncData } from './useAsyncData';

const loadOptions = () => authApi.getOptions();

/**
 * Whether the server can send email. Null until that is known; false if it can't
 * be found out, because the forms then still show the server's own error.
 */
export function useEmailEnabled(): boolean | null {
    const { data, error } = useAsyncData(loadOptions);
    if (error) return false;
    return data ? data.emailEnabled : null;
}
