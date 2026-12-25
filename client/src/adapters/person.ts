import type { Person, Role } from '../types';

type Named = Pick<Person, 'email' | 'firstName' | 'lastName'>;

export const ROLE_LABELS: Record<Role, string> = {
    EMPLOYEE: 'Employee',
    MANAGER: 'Manager',
    ADMIN: 'Admin',
};

/** Full name, or the part of the email before the @ if no name is set. */
export function getDisplayName({ email, firstName, lastName }: Named): string {
    return [firstName, lastName].filter(Boolean).join(' ') || email.split('@')[0];
}

export function getInitials(person: Named): string {
    const words = getDisplayName(person).split(/[\s._-]+/).filter(Boolean);
    const initials = words.length > 1 ? words[0][0] + words[words.length - 1][0] : words[0].slice(0, 2);
    return initials.toUpperCase();
}

/** Splits a "Full Name" field into the first and last name the API stores. */
export function splitFullName(fullName: string): { firstName: string; lastName: string } {
    const [firstName = '', ...rest] = fullName.trim().split(/\s+/);
    return { firstName, lastName: rest.join(' ') };
}
