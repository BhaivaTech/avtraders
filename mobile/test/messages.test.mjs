import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayLabel, textParts, timeLabel, toBubble, toList } from '../src/messages.js';

const now = new Date(2027, 0, 10, 15, 0);
const row = (id, at, extra = {}) => ({ id, sender_role: 'farmer', text: 'hi', meta: '{}', created_at: at, ...extra });

test('marks only the first message of each day, newest first', () => {
  const list = toList([
    row(1, new Date(2027, 0, 8, 9, 0)), row(2, new Date(2027, 0, 9, 9, 0)),
    row(3, new Date(2027, 0, 9, 10, 0)), row(4, new Date(2027, 0, 10, 8, 0)),
  ], now);
  assert.deepEqual(list.map((b) => [b.id, b.day]), [[4, 'Today'], [3, null], [2, 'Yesterday'], [1, '8 Jan 2027']]);
});

test('reads quotations, their payment state and spray details', () => {
  assert.deepEqual(toBubble(row(1, now, { meta: '{"amount":1250,"payment_status":"PAID"}' })).quote, { amount: 1250, state: 'paid' });
  assert.equal(toBubble(row(1, now, { meta: { amount: 10 } })).quote.state, 'unpaid');
  assert.deepEqual(toBubble(row(1, now, { meta: '{"spray":{"date":null,"chemical":"Neem"}}' })).spray, [['Medicine used', 'Neem']]);
});

test('survives broken data', () => {
  const b = toBubble(row(1, 'not a date', { meta: '{oops', text: null }));
  assert.equal(b.quote, null);
  assert.equal(b.text, '');
  assert.equal(dayLabel(b.at, now) + timeLabel(b.at), '');
});

test('finds only web links in text', () => {
  assert.deepEqual(textParts('Track: https://a.in/x ok javascript:alert(1)').filter((p) => p.link).map((p) => p.text), ['https://a.in/x']);
});

test('shows midnight and noon correctly', () => {
  assert.equal(timeLabel(new Date(2027, 0, 1, 0, 5)), '12:05 am');
  assert.equal(timeLabel(new Date(2027, 0, 1, 12, 0)), '12:00 pm');
});
