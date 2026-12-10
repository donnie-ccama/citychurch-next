import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isProofOfLifePhotoUrl, extractPhotoFilename } from './proof-of-life.ts';

const base = 'https://abc.supabase.co';
const id = '123e4567-e89b-12d3-a456-426614174000';
const good = `${base}/storage/v1/object/public/proof-of-life-photos/${id}.jpg`;

test('accepts a good URL and returns the file name', () => {
  assert.equal(isProofOfLifePhotoUrl(good, base), true);
  assert.equal(extractPhotoFilename(good, base), `${id}.jpg`);
});
test('handles a supabaseUrl with a trailing slash', () => {
  assert.equal(isProofOfLifePhotoUrl(good, `${base}/`), true);
  assert.equal(extractPhotoFilename(good, `${base}/`), `${id}.jpg`);
});
test('accepts every allowed extension, in any case', () => {
  for (const e of ['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'JPG', 'HEIC', 'PnG']) {
    assert.equal(isProofOfLifePhotoUrl(`${base}/storage/v1/object/public/proof-of-life-photos/${id}.${e}`, base), true, e);
  }
});
test('rejects another bucket', () => {
  assert.equal(isProofOfLifePhotoUrl(`${base}/storage/v1/object/public/other/${id}.jpg`, base), false);
});
test('rejects traversal, plain and encoded', () => {
  const p = `${base}/storage/v1/object/public/proof-of-life-photos/`;
  assert.equal(isProofOfLifePhotoUrl(`${p}../${id}.jpg`, base), false);
  assert.equal(isProofOfLifePhotoUrl(`${p}%2e%2e/${id}.jpg`, base), false);
  assert.equal(isProofOfLifePhotoUrl(`${p}%2e%2e%2f${id}.jpg`, base), false);
});
test('rejects a non-UUID name or bad extension', () => {
  const p = `${base}/storage/v1/object/public/proof-of-life-photos/`;
  assert.equal(isProofOfLifePhotoUrl(`${p}photo.jpg`, base), false);
  assert.equal(isProofOfLifePhotoUrl(`${p}${id}.svg`, base), false);
  assert.equal(isProofOfLifePhotoUrl(`${p}${id}`, base), false);
});
test('rejects a query string or fragment', () => {
  assert.equal(isProofOfLifePhotoUrl(`${good}?x=1`, base), false);
  assert.equal(isProofOfLifePhotoUrl(`${good}#x`, base), false);
});
test('rejects http and lookalike hosts', () => {
  assert.equal(isProofOfLifePhotoUrl(good.replace('https', 'http'), base), false);
  assert.equal(isProofOfLifePhotoUrl(good.replace('abc.supabase.co', 'abc.supabase.co.evil.com'), base), false);
});
test('extractPhotoFilename returns null for bad input', () => {
  assert.equal(extractPhotoFilename('nonsense', base), null);
  assert.equal(extractPhotoFilename(good, ''), null);
});
