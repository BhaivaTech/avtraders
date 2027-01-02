import assert from 'node:assert/strict';
import { test } from 'node:test';
import { uploadedPart } from '../src/progress.js';

test('shows half when half is sent, even though the phone counts twice', () => {
  const total = 1000000;
  assert.equal(uploadedPart({ loaded: total, total }, true), 0.5);
  assert.equal(uploadedPart({ loaded: 2 * total, total }, true), 1);
  assert.equal(uploadedPart({ loaded: total, total }, false), 1);
  assert.equal(uploadedPart({ loaded: 200, total: 200 }, true), 1);
});
