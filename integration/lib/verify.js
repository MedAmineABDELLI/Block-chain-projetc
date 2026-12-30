'use strict';
const crypto = require('crypto');

// Must stay identical to saltedHash() in the existing lib/common.js.
function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value !== null && typeof value === 'object') {
    return '{' + Object.keys(value).sort().map((key) => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
  }
  return JSON.stringify(value);
}
function saltedHash(record, salt) {
  return crypto.createHash('sha256').update(canonical(record) + salt, 'utf8').digest('hex');
}

function decodeHcsMessage(encodedMessage) {
  const message = JSON.parse(Buffer.from(encodedMessage, 'base64').toString('utf8'));
  if (!message || typeof message !== 'object' || !message.fabricTxId || !message.recordId || !/^[a-f0-9]{64}$/i.test(message.hash || '')) {
    throw new Error('HCS message does not have the expected {recordId, fabricTxId, hash} structure.');
  }
  return message;
}

function verifyRecord(record, salt, publicHash) {
  if (!record || typeof record !== 'object') throw new Error('Record must be a JSON object.');
  if (typeof salt !== 'string' || salt.length === 0) throw new Error('Missing private salt.');
  if (typeof publicHash !== 'string' || !/^[a-f0-9]{64}$/i.test(publicHash)) throw new Error('Invalid public SHA-256 hash.');
  const calculatedHash = saltedHash(record, salt);
  return { valid: calculatedHash === publicHash.toLowerCase(), calculatedHash, publicHash: publicHash.toLowerCase() };
}

module.exports = { canonical, saltedHash, decodeHcsMessage, verifyRecord };
