import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rejectBots, BOT_REJECT_MESSAGE} from './bot-guard.ts';

test('human passes', async () => {
  assert.equal(await rejectBots(async () => ({isBot: false})), null);
});

test('bot gets 403 with the form message', async () => {
  const res = await rejectBots(async () => ({isBot: true}));
  assert.equal(res?.status, 403);
  assert.deepEqual(await res?.json(), {error: BOT_REJECT_MESSAGE});
});
