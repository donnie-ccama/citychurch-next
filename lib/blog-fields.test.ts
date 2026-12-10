import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pickBlogUpdate} from './blog-fields.ts';

test('drops id and timestamps', () => {
  const out = pickBlogUpdate({id: 'x', title: 't', created_at: 'c', updated_at: 'u', is_admin: true});
  assert.deepEqual(out, {title: 't'});
});
test('keeps every allowed field', () => {
  const body = {
    title: 't', slug: 's', content: 'c', excerpt: 'e', category: 'Outreach',
    author: 'a', featured_image: null, published: true, reading_time: 3,
  };
  assert.deepEqual(pickBlogUpdate(body), body);
});
test('keeps falsy allowed values', () => {
  assert.deepEqual(pickBlogUpdate({published: false, reading_time: 0}), {published: false, reading_time: 0});
});
