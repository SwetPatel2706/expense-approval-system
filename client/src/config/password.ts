const MIN_PASSWORD_LENGTH = 8;

/** What is wrong with a new password, if anything. The server checks this as well. */
export function getPasswordProblem(password: string): string | undefined {
    return password.length < MIN_PASSWORD_LENGTH
        ? `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`
        : undefined;
}
