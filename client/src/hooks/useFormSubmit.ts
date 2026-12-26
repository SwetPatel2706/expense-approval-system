import { useState } from 'react';
import { getErrorMessage } from '../api/http';

/** Tracks the state of a form while it is sent. */
export function useFormSubmit() {
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    /** `problem` is what is wrong with the input; the form is only sent without one. */
    const submit = async (problem: string | false | undefined, send: () => Promise<void>) => {
        setError(problem || '');
        if (problem) return;

        setIsLoading(true);
        try {
            await send();
        } catch (err) {
            setError(getErrorMessage(err, 'Something went wrong. Please try again.'));
        }
        setIsLoading(false);
    };

    return { error, isLoading, submit };
}
