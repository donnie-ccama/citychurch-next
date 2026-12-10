import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  carouselFolderId,
  isDriveFileId,
  isServableCarouselFile,
  safeFileName,
} from './carousel.ts';

test('isDriveFileId accepts Drive ids', () => {
  assert.equal(isDriveFileId('10mpnGFSKI0GDdAt4Gcgtk5vVVQN3qNNI'), true);
  assert.equal(isDriveFileId('abc_DEF-123456'), true);
});
test('isDriveFileId rejects bad ids', () => {
  assert.equal(isDriveFileId(''), false);
  assert.equal(isDriveFileId('short'), false);
  assert.equal(isDriveFileId('abc/../def123456'), false);
  assert.equal(isDriveFileId('a'.repeat(101)), false);
  assert.equal(isDriveFileId('abc def 123456'), false);
});

test('servable: image in the folder', () => {
  assert.equal(isServableCarouselFile({parents: ['f'], mimeType: 'image/png'}, 'f'), true);
});
test('not servable: other folder', () => {
  assert.equal(isServableCarouselFile({parents: ['other'], mimeType: 'image/png'}, 'f'), false);
});
test('not servable: no parents', () => {
  assert.equal(isServableCarouselFile({mimeType: 'image/png'}, 'f'), false);
});
test('not servable: not an image', () => {
  assert.equal(isServableCarouselFile({parents: ['f'], mimeType: 'text/html'}, 'f'), false);
});
test('not servable: missing mime type', () => {
  assert.equal(isServableCarouselFile({parents: ['f']}, 'f'), false);
});
test('not servable: trashed', () => {
  assert.equal(isServableCarouselFile({parents: ['f'], mimeType: 'image/png', trashed: true}, 'f'), false);
});
test('not servable: SVG', () => {
  assert.equal(isServableCarouselFile({parents: ['f'], mimeType: 'image/svg+xml'}, 'f'), false);
});

test('safeFileName keeps word chars, dot and dash', () => {
  assert.equal(safeFileName('photo-1.final_v2.jpg'), 'photo-1.final_v2.jpg');
});
test('safeFileName strips header-breaking chars', () => {
  assert.equal(safeFileName('a"b\r\nX: y/../z'), 'abX_y..z'.replace('_', ''));
});
test('safeFileName falls back when empty', () => {
  assert.equal(safeFileName('"\r\n'), 'citychurch-photo');
});

test('carouselFolderId uses env var when set', () => {
  const old = process.env.GOOGLE_DRIVE_CAROUSEL_FOLDER_ID;
  process.env.GOOGLE_DRIVE_CAROUSEL_FOLDER_ID = 'envFolder123';
  assert.equal(carouselFolderId(), 'envFolder123');
  delete process.env.GOOGLE_DRIVE_CAROUSEL_FOLDER_ID;
  assert.equal(carouselFolderId(), '10mpnGFSKI0GDdAt4Gcgtk5vVVQN3qNNI');
  if (old !== undefined) process.env.GOOGLE_DRIVE_CAROUSEL_FOLDER_ID = old;
});
