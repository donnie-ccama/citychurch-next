import {test} from 'node:test';
import assert from 'node:assert/strict';
import {adminDecision} from './admin-guard.ts';

test('no session is unauthenticated', () => assert.equal(adminDecision(null, ['a@x.org']), 'unauthenticated'));
test('empty allowlist denies', () => assert.equal(adminDecision('a@x.org', []), 'forbidden'));
test('match ignores case', () => assert.equal(adminDecision('A@X.org', ['a@x.org']), 'ok'));
test('other email is forbidden', () => assert.equal(adminDecision('b@x.org', ['a@x.org']), 'forbidden'));
