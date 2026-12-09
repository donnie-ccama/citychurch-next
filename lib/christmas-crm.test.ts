import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildChristmasCrmPayload, type ChristmasCrmSignup } from './christmas-crm.ts';

const signup: ChristmasCrmSignup = {
  eventDate: '2026-12-16',
  status: 'confirmed',
  confirmationCode: 'CC26-6F0D999F',
  contactName: '  Lillian Jane Sanchez ',
  email: ' family@example.com ',
  phone: '1 (806) 555-0100',
  guestCount: 3,
  notes: 'Regular church attendance: No',
};

test('a confirmed signup becomes a CRM payload for its party', () => {
  assert.deepEqual(buildChristmasCrmPayload(signup, 'shared-secret'), {
    secret: 'shared-secret',
    party: 'DEC_16',
    firstName: 'Lillian Jane',
    lastName: 'Sanchez',
    email: 'family@example.com',
    phone: '1 (806) 555-0100',
    partySize: '3',
    confirmationCode: 'CC26-6F0D999F',
    notes: 'Regular church attendance: No',
  });
});

test('a waitlisted signup is sent with the shared WAITLIST party', () => {
  assert.equal(buildChristmasCrmPayload({ ...signup, status: 'waitlisted', eventDate: null }, 's')?.party, 'WAITLIST');
  assert.equal(buildChristmasCrmPayload({ ...signup, status: 'waitlisted', eventDate: '' }, 's')?.party, 'WAITLIST');
});

test('confirmed signups on other dates and cancelled signups are not sent', () => {
  assert.equal(buildChristmasCrmPayload({ ...signup, eventDate: '2026-12-14' }, 's'), null);
  assert.equal(buildChristmasCrmPayload({ ...signup, eventDate: null }, 's'), null);
  assert.equal(buildChristmasCrmPayload({ ...signup, status: 'cancelled' }, 's'), null);
});

test('a one-word name keeps the word as the first name', () => {
  assert.equal(buildChristmasCrmPayload({ ...signup, contactName: 'Cher' }, 's')?.firstName, 'Cher');
});
