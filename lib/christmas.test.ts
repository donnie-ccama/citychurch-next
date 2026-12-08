import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHRISTMAS_PARTY_INVITE_LINE,
  CHRISTMAS_PARTY_NAME,
  CHRISTMAS_PARTY_PLACE,
  formatPartySchedule,
  isChristmasPartySeason,
} from './christmas.ts';

test('the party copy matches the approved details', () => {
  assert.equal(CHRISTMAS_PARTY_NAME, 'Citychurch Christmas Party');
  assert.equal(CHRISTMAS_PARTY_PLACE, 'Citychurch’s Cafe, 205 S. Polk St');
  assert.match(CHRISTMAS_PARTY_INVITE_LINE, /Space is limited, so reserve your table today!$/);
});

test('the schedule shows doors and dinner and no end time', () => {
  assert.equal(formatPartySchedule('18:00:00', '18:30:00'), 'Doors 6:00 PM · Dinner 6:30 PM');
});

test('the party season ends after December 16', () => {
  assert.equal(isChristmasPartySeason('2026-12-07'), true);
  assert.equal(isChristmasPartySeason('2026-12-16'), true);
  assert.equal(isChristmasPartySeason('2026-12-17'), false);
});
