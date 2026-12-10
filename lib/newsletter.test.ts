import assert from 'node:assert/strict';
import test from 'node:test';
import { pickNewsletterTag } from './newsletter.ts';

test('unknown tag falls back to the default tag', () => {
  assert.equal(pickNewsletterTag('evil-tag'), 'website-signup-2026');
});

test('non-string input falls back to the default tag', () => {
  assert.equal(pickNewsletterTag(undefined), 'website-signup-2026');
  assert.equal(pickNewsletterTag(42), 'website-signup-2026');
});

test('known tags stay', () => {
  assert.equal(pickNewsletterTag('website-signup-2026'), 'website-signup-2026');
  assert.equal(
    pickNewsletterTag('summer-mission-2026-impact-report'),
    'summer-mission-2026-impact-report'
  );
});
