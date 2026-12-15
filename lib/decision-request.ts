// Validates the /jesus decision form and builds the payload for the CRM workflow
// "Counseling request from website".

export type DecisionType = 'SALVATION' | 'PASTOR_QUESTION';

export type DecisionRequest = {
  requestType: DecisionType;
  fullName: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  question: string;
};

export type DecisionValidation =
  | { ok: true; spam: boolean; value: DecisionRequest }
  | { ok: false; error: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(value: unknown, maxLength = 200): string {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, maxLength) : '';
}

export function splitName(fullName: string): { firstName: string; lastName: string } {
  const names = fullName.split(' ').filter(Boolean);
  const lastName = names.length > 1 ? (names.pop() ?? '') : '';
  return { firstName: names.join(' '), lastName };
}

// `website` is a hidden honeypot field. People never fill it in; bots do.
export function validateDecisionRequest(body: unknown): DecisionValidation {
  const data = (body ?? {}) as Record<string, unknown>;
  const requestType: DecisionType = data.requestType === 'PASTOR_QUESTION' ? 'PASTOR_QUESTION' : 'SALVATION';
  const fullName = text(data.fullName);
  const email = text(data.email).toLowerCase();
  const phone = text(data.phone, 40);
  const street = text(data.street);
  const city = text(data.city, 100);
  const state = text(data.state, 50);
  const postalCode = text(data.postalCode, 20);
  const question = typeof data.question === 'string' ? data.question.trim().slice(0, 4000) : '';

  if (!fullName) return { ok: false, error: 'Please enter your full name.' };
  if (!EMAIL_PATTERN.test(email)) return { ok: false, error: 'Please enter a valid email address.' };
  if (phone.replace(/\D/g, '').length < 10) return { ok: false, error: 'Please enter a phone number with area code.' };
  if (!street || !city || !state || !postalCode) return { ok: false, error: 'Please enter your full address.' };
  if (requestType === 'PASTOR_QUESTION' && !question) {
    return { ok: false, error: 'Please type your question for the Pastor.' };
  }

  return {
    ok: true,
    spam: text(data.website) !== '',
    value: {
      requestType,
      fullName,
      ...splitName(fullName),
      email,
      phone,
      street,
      city,
      state,
      postalCode,
      question,
    },
  };
}

export function buildDecisionPayload(request: DecisionRequest, secret: string) {
  return {
    secret,
    requestType: request.requestType,
    firstName: request.firstName,
    lastName: request.lastName,
    email: request.email,
    phone: request.phone.replace(/\D/g, '').slice(-10),
    street: request.street,
    city: request.city,
    state: request.state,
    postalCode: request.postalCode,
    question: request.question,
  };
}

export async function syncDecisionToCrm(request: DecisionRequest): Promise<void> {
  const webhookUrl = process.env.CRM_COUNSELING_WEBHOOK_URL;
  const secret = process.env.CRM_COUNSELING_WEBHOOK_SECRET ?? '';
  if (!webhookUrl || !secret) {
    throw new Error('CRM counseling webhook is not configured');
  }

  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildDecisionPayload(request, secret)),
  });

  if (!response.ok) {
    throw new Error(`CRM webhook failed: ${response.status} ${await response.text()}`);
  }
}
