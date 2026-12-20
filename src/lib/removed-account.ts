// Removed sub-agent accounts keep their booking history but lose their login
// and personal details. Their email is rewritten to this domain so they can
// be told apart and hidden from the sub-agent lists.
export const REMOVED_EMAIL_DOMAIN = "removed.invalid";
export const NOT_REMOVED = { NOT: { email: { endsWith: `@${REMOVED_EMAIL_DOMAIN}` } } } as const;
