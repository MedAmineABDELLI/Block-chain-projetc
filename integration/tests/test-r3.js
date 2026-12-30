'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  canonical,
  saltedHash,
  decodeHcsMessage,
  verifyRecord
} = require('../lib/verify');

const record = {
  trialId: 'T013055',
  status: 'RESULTS_PUBLISHED',
  primaryEndpoint: 'overall_survival',
  version: 1
};

const salt = 'test-private-salt-123';
const hash = saltedHash(record, salt);

test('1. Canonical JSON produces the same result regardless of key order', () => {
  const a = { name: 'trial', version: 1, status: 'LOCKED' };
  const b = { status: 'LOCKED', name: 'trial', version: 1 };

  assert.equal(canonical(a), canonical(b));
  assert.equal(saltedHash(a, salt), saltedHash(b, salt));
});

test('2. Original record verifies with the correct salt and hash', () => {
  const result = verifyRecord(record, salt, hash);

  assert.equal(result.valid, true);
  assert.equal(result.calculatedHash, hash);
});

test('3. Modified record is rejected', () => {
  const modifiedRecord = { ...record, status: 'ALTERED' };
  const result = verifyRecord(modifiedRecord, salt, hash);

  assert.equal(result.valid, false);
});

test('4. Incorrect salt is rejected', () => {
  const result = verifyRecord(record, 'wrong-salt', hash);

  assert.equal(result.valid, false);
});

test('5. Valid HCS message is decoded correctly', () => {
  const message = {
    recordId: 'T013055/RESULTS_PUBLISHED',
    fabricTxId: 'fabric-transaction-123',
    hash
  };

  const encoded = Buffer.from(JSON.stringify(message)).toString('base64');
  const decoded = decodeHcsMessage(encoded);

  assert.deepEqual(decoded, message);
});

test('6. Malformed HCS message is rejected', () => {
  const malformed = Buffer.from(
    JSON.stringify({ recordId: 'T013055/RESULTS_PUBLISHED' })
  ).toString('base64');

  assert.throws(() => decodeHcsMessage(malformed));
});
