// Sends a Christmas party signup to the Citychurch CRM workflow
// "Christmas Banquet registration from sheet". A confirmed signup carries its
// party (DEC_15 or DEC_16): the workflow marks the household Registered and adds
// the family to that party's guest list. A waitlisted signup carries
// party WAITLIST because the shared waitlist covers both parties.

const PARTY_BY_EVENT_DATE: Record<string, string> = {
  '2026-12-15': 'DEC_15',
  '2026-12-16': 'DEC_16',
};

export type ChristmasCrmSignup = {
  eventDate: string | null;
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
  let party: string | undefined;
  if (signup.status === 'waitlisted') {
    party = 'WAITLIST';
  } else if (signup.status === 'confirmed' && signup.eventDate) {
    party = PARTY_BY_EVENT_DATE[signup.eventDate.slice(0, 10)];
  }
  if (!party) return null;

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
    throw new Error('Christmas CRM registration delivery not configured');
  }

  const payload = buildChristmasCrmPayload(signup, secret);
  if (!payload) return;

  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`CRM webhook failed: ${response.status}`);
  }
}
