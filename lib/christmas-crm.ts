// Sends a confirmed Christmas banquet signup to the Citychurch CRM workflow
// "Christmas Banquet registration from sheet". The workflow marks the household
// Registered for its party and adds the family to that party's guest list.

const PARTY_BY_EVENT_DATE: Record<string, string> = {
  '2026-12-15': 'DEC_15',
  '2026-12-16': 'DEC_16',
};

export type ChristmasCrmSignup = {
  eventDate: string;
  status: string;
  confirmationCode: string;
  contactName: string;
  email: string;
  phone: string;
  guestCount: number;
  notes: string;
};

export type ChristmasCrmPayload = {
  secret: string;
  party: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  partySize: string;
  confirmationCode: string;
  notes: string;
};

export function buildChristmasCrmPayload(
  signup: ChristmasCrmSignup,
  secret: string
): ChristmasCrmPayload | null {
  const party = PARTY_BY_EVENT_DATE[signup.eventDate.slice(0, 10)];
  if (!party || signup.status !== 'confirmed') return null;

  const names = signup.contactName.trim().split(/\s+/);
  const lastName = names.length > 1 ? (names.pop() ?? '') : '';

  return {
    secret,
    party,
    firstName: names.join(' '),
    lastName,
    email: signup.email.trim(),
    phone: signup.phone.trim(),
    partySize: String(signup.guestCount),
    confirmationCode: signup.confirmationCode,
    notes: signup.notes.slice(0, 1000),
  };
}

export async function syncChristmasSignupToCrm(signup: ChristmasCrmSignup): Promise<void> {
  const webhookUrl = process.env.CRM_CHRISTMAS_WEBHOOK_URL;
  const secret = process.env.CRM_CHRISTMAS_WEBHOOK_SECRET;

  if (!webhookUrl || !secret) {
    console.warn('[CRM Sync - Christmas] Not configured. Skipping', signup.confirmationCode);
    return;
  }

  const payload = buildChristmasCrmPayload(signup, secret);
  if (!payload) return;

  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`CRM webhook failed: ${response.status} ${await response.text()}`);
  }
}
