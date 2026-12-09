import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildNewsletterPayload, buildWebsiteFormPayload, splitFullName } from './website-crm.ts';

test('a full name splits so the last word is the last name', () => {
  assert.deepEqual(splitFullName('  Lillian Jane Sanchez '), { firstName: 'Lillian Jane', lastName: 'Sanchez' });
  assert.deepEqual(splitFullName('Cher'), { firstName: 'Cher', lastName: '' });
});

test('a form submission becomes a CRM payload with one detail per paragraph', () => {
  assert.deepEqual(
    buildWebsiteFormPayload(
      {
        form: 'EVENT_REGISTRATION',
        firstName: ' Jane ',
        lastName: 'Doe',
        email: ' Jane@Example.com ',
        subject: 'Fall Festival',
        details: ['Number of people: 3', '', ' Comments: none '],
      },
      'shared-secret'
    ),
    {
      secret: 'shared-secret',
      form: 'EVENT_REGISTRATION',
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane@example.com',
      phone: '',
      subject: 'Fall Festival',
      details: 'Number of people: 3\n\nComments: none',
    }
  );
});

test('a newsletter signup becomes a CRM payload', () => {
  assert.deepEqual(buildNewsletterPayload({ email: ' A@B.org ', tag: 'website-signup-2026' }, 's'), {
    secret: 's',
    email: 'a@b.org',
    firstName: '',
    tag: 'website-signup-2026',
  });
});
