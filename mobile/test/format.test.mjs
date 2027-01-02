import assert from 'node:assert/strict';
import { test } from 'node:test';
import { columnLabel, dateTime, ebookTags, fileType, orderTag, plural } from '../src/admin/format.js';

test('names the days, weeks and months of a chart', () => {
  assert.equal(columnLabel({ from: '2027-01-02', to: '2027-01-02' }, 'day'), '2 Jan');
  assert.equal(columnLabel({ from: '2026-12-27', to: '2027-01-02' }, 'week'), '27 Dec to 2 Jan');
  assert.equal(columnLabel({ from: '2026-12-01', to: '2026-12-31' }, 'month'), 'Dec 2026');
});

test('says what happened with the ebooks of a farmer', () => {
  const none = { bought: 0, not_downloaded: 0, pending: 0, failed: 0 };
  assert.deepEqual(ebookTags(none), [['off', 'No ebook order yet']]);
  assert.deepEqual(ebookTags({ ...none, pending: 1, failed: 2 }), [['warn', '1 payment not finished'], ['bad', '2 payment failed']]);
  assert.deepEqual(ebookTags({ ...none, bought: 2 }), [['good', '2 bought · downloaded']]);
  assert.deepEqual(ebookTags({ ...none, bought: 1, not_downloaded: 1 }), [['warn', '1 bought · not downloaded']]);
  assert.deepEqual(ebookTags({ ...none, bought: 3, not_downloaded: 1 }), [['warn', '3 bought · 1 not downloaded']]);
  assert.deepEqual(['pending', 'failed', 'paid'].map((status) => orderTag({ status, download_count: 0 })[0]), ['warn', 'bad', 'warn']);
  assert.deepEqual(orderTag({ status: 'paid', download_count: 2 }), ['good', 'Paid, downloaded']);
});

test('shows a date with its time, and nothing for a missing date', () => {
  const now = new Date(2027, 0, 10, 15, 0);
  assert.equal(dateTime(new Date(2027, 0, 10, 9, 5), now), 'Today, 9:05 am');
  assert.equal(dateTime(undefined, now), '');
});

test('uses one or many', () => {
  assert.deepEqual([0, 1, 2].map((n) => plural(n, 'copy', 'copies')), ['0 copies', '1 copy', '2 copies']);
});

test('reads the file type from the file itself', () => {
  assert.deepEqual(fileType(new TextEncoder().encode('%PDF-1.7')), ['application/pdf', 'pdf']);
  assert.deepEqual(fileType(Uint8Array.of(0xff, 0xd8, 0xff, 0xe0)), ['image/jpeg', 'jpg']);
  assert.deepEqual(fileType(Uint8Array.of(0x89, 0x50, 0x4e, 0x47)), ['image/png', 'png']);
  assert.equal(fileType(new TextEncoder().encode('<html>')), null);
  assert.equal(fileType(new Uint8Array()), null);
});
