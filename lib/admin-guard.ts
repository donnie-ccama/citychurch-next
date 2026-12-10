import { normalizeEmail } from './dtk/access.ts';

export type AdminDecision = 'ok' | 'unauthenticated' | 'forbidden';

// Pure check. An empty allowlist denies everyone.
export function adminDecision(email: string | null, allowlist: string[]): AdminDecision {
  if (!email) return 'unauthenticated';
  return allowlist.map(normalizeEmail).includes(normalizeEmail(email)) ? 'ok' : 'forbidden';
}
