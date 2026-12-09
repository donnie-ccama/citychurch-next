import { timingSafeEqual } from 'node:crypto';

export function matchesSecret(actual: string | null, expected: string | undefined): boolean {
  if (!actual || !expected || expected.replace(/^Bearer /, '').length < 32) return false;
  const a = Buffer.from(actual); const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
export function emailAllowed(email: string | undefined, list: string | undefined): boolean {
  return !!email && (list ?? '').split(',').map(v => v.trim().toLowerCase()).filter(Boolean).includes(email.toLowerCase());
}
export function validToken(token: string): boolean { return /^[a-f0-9]{64}$/.test(token); }
export function escapeTicketHtml(value: string): string {
  return value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
}
export function parseApproval(body: unknown) {
  if (!body || typeof body !== 'object') throw new Error('Invalid approval');
  const b = body as Record<string, unknown>;
  if (typeof b.confirmationCode !== 'string' || !/^CC\d{2}-[A-Z0-9]{8}$/.test(b.confirmationCode)
    || typeof b.eventDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(b.eventDate)
    || typeof b.crmRegistrationId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(b.crmRegistrationId)
    || typeof b.status !== 'string' || !['pending','approved','declined','revoked'].includes(b.status)
    || typeof b.updatedAt !== 'string' || !/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(b.updatedAt) || !Number.isFinite(Date.parse(b.updatedAt))) {
    throw new Error('Invalid approval');
  }
  return { confirmationCode:b.confirmationCode,eventDate:b.eventDate,crmRegistrationId:b.crmRegistrationId,status:b.status,updatedAt:b.updatedAt };
}
