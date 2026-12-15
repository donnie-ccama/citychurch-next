import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDecisionPayload, validateDecisionRequest } from './decision-request.ts';

const VALID = {
  requestType: 'SALVATION',
  fullName: '  Mary Ann   Lopez ',
  email: ' Mary@Example.com ',
  phone: '(806) 555-0100',
  street: '205 S. Polk St',
  city: 'Amarillo',
  state: 'TX',
  postalCode: '79101',
};

test('a salvation decision is valid without a question', () => {
  const result = validateDecisionRequest(VALID);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.spam, false);
  assert.equal(result.value.firstName, 'Mary Ann');
  assert.equal(result.value.lastName, 'Lopez');
  assert.equal(result.value.email, 'mary@example.com');
});

test('a question for the Pastor needs the question', () => {
  const result = validateDecisionRequest({ ...VALID, requestType: 'PASTOR_QUESTION' });
  assert.deepEqual(result, { ok: false, error: 'Please type your question for the Pastor.' });
});

test('each contact detail is required', () => {
  for (const field of ['fullName', 'email', 'phone', 'street', 'city', 'state', 'postalCode']) {
    const result = validateDecisionRequest({ ...VALID, [field]: '' });
    assert.equal(result.ok, false, field);
  }
});

test('an unknown request type is saved as a salvation decision', () => {
  const result = validateDecisionRequest({ ...VALID, requestType: 'OTHER' });
  assert.equal(result.ok && result.value.requestType, 'SALVATION');
});

test('the honeypot marks a bot', () => {
  const result = validateDecisionRequest({ ...VALID, website: 'spam.example' });
  assert.equal(result.ok && result.spam, true);
});

test('the CRM payload keeps the last 10 phone digits', () => {
  const result = validateDecisionRequest({ ...VALID, phone: '+1 806-555-0100' });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  const payload = buildDecisionPayload(result.value, 'shared-secret');
  assert.equal(payload.phone, '8065550100');
  assert.equal(payload.secret, 'shared-secret');
  assert.equal(payload.requestType, 'SALVATION');
});
