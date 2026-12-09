import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHRISTMAS_PARTY_INVITE_LINE,
  CHRISTMAS_PARTY_NAME,
  CHRISTMAS_PARTY_PLACE,
  CHRISTMAS_SEAT_CAPACITY,
  canSeat,
  formatGamesStartLine,
  formatPartySchedule,
  isChristmasPartySeason,
  seatsAvailable,
  type ChristmasBanquet,
} from './christmas.ts';

const banquet: ChristmasBanquet = {
  id: '00000000-0000-4000-8000-000000000015',
  event_id: '00000000-0000-4000-8000-000000002026',
  event_date: '2026-12-15',
  doors_open: '18:00:00',
  dinner_at: '18:30:00',
  ends_at: '19:30:00',
  display_order: 1,
  seat_capacity: 130,
  seats_reserved: 125,
  active: true,
};

test('the party copy matches the approved details', () => {
  assert.equal(CHRISTMAS_PARTY_NAME, 'Citychurch Christmas Party');
  assert.equal(CHRISTMAS_PARTY_PLACE, 'Citychurch’s Cafe, 205 S. Polk St');
  assert.equal(
    CHRISTMAS_PARTY_INVITE_LINE,
    'Everyone is invited. Space is limited, so reserve your place today!'
  );
  assert.doesNotMatch(CHRISTMAS_PARTY_INVITE_LINE, /table/i);
});

test('each party has 130 seats', () => {
  assert.equal(CHRISTMAS_SEAT_CAPACITY, 130);
});

test('the schedule shows games and dinner and no end time', () => {
  assert.equal(
    formatPartySchedule('18:00:00', '18:30:00'),
    'Games & activities 6:00 PM · Dinner 6:30 PM'
  );
});

test('the games line uses the start time from the data', () => {
  assert.equal(formatGamesStartLine('18:00:00'), 'Games and activities begin at 6:00 PM.');
});

test('seatsAvailable counts open seats and never goes below zero', () => {
  assert.equal(seatsAvailable(banquet), 5);
  assert.equal(seatsAvailable({ ...banquet, seats_reserved: 0 }), 130);
  assert.equal(seatsAvailable({ ...banquet, seats_reserved: 140 }), 0);
});

test('canSeat is true only when every guest fits', () => {
  assert.equal(canSeat(banquet, 5), true);
  assert.equal(canSeat(banquet, 6), false);
  assert.equal(canSeat({ ...banquet, seats_reserved: 130 }, 1), false);
});

test('the party season ends after December 16', () => {
  assert.equal(isChristmasPartySeason('2026-12-07'), true);
  assert.equal(isChristmasPartySeason('2026-12-16'), true);
  assert.equal(isChristmasPartySeason('2026-12-17'), false);
});
