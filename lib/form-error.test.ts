import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readError } from './form-error.ts';

const FALLBACK = 'Call (806) 371-0089.';
const json = (body: unknown, status = 400) => new Response(JSON.stringify(body), { status });

test('returns the server error text', async () => {
  assert.equal(await readError(json({ error: 'Bad email' }), FALLBACK), 'Bad email');
});
test('falls back when the body has no error', async () => {
  assert.equal(await readError(json({}), FALLBACK), FALLBACK);
});
test('falls back when error is empty or not a string', async () => {
  assert.equal(await readError(json({ error: '' }), FALLBACK), FALLBACK);
  assert.equal(await readError(json({ error: 5 }), FALLBACK), FALLBACK);
});
test('falls back when the body is not JSON', async () => {
  assert.equal(await readError(new Response('<html>', { status: 500 }), FALLBACK), FALLBACK);
});
