'use strict';
// R3: retrieve a public HCS message and verify it against the private local record + salt.
// Usage: node check.js <fabricTxId> [--record-file modified-or-original-record.json]
const fs = require('fs');
const path = require('path');
const { ROOT, MIRROR, topicId, readJson } = require('./lib/common');
const { decodeHcsMessage, verifyRecord } = require('./lib/verify');
const SALTS_FILE = path.join(ROOT, 'salts.json');

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Mirror Node HTTP ${response.status}: ${url}`);
  return response.json();
}

async function findMessage(topic, fabricTxId) {
  let next = `/api/v1/topics/${encodeURIComponent(topic)}/messages?order=asc&limit=100`;
  while (next) {
    const page = await getJson(MIRROR + next);
    for (const item of page.messages || []) {
      try {
        const decoded = decodeHcsMessage(item.message);
        if (decoded.fabricTxId === fabricTxId) {
          return { message: decoded, sequenceNumber: item.sequence_number, consensusTimestamp: item.consensus_timestamp };
        }
      } catch (error) {
        // Ignore unrelated/non-D4 messages, but malformed D4 messages are not accepted as matches.
      }
    }
    next = page.links && page.links.next ? page.links.next : null;
  }
  return null;
}

async function main() {
  const fabricTxId = process.argv[2];
  if (!fabricTxId) throw new Error('Usage: node check.js <fabricTxId> [--record-file record.json]');
  const recordFileIndex = process.argv.indexOf('--record-file');
  const overrideFile = recordFileIndex >= 0 ? process.argv[recordFileIndex + 1] : null;
  if (recordFileIndex >= 0 && !overrideFile) throw new Error('--record-file requires a JSON file path.');

  const topic = topicId();
  console.log(`Looking for Fabric transaction ${fabricTxId} on HCS topic ${topic}...`);
  const found = await findMessage(topic, fabricTxId);
  if (!found) {
    console.error('NOT FOUND: no matching Fabric transaction ID exists in the public HCS topic.');
    process.exitCode = 2;
    return;
  }
  const salts = readJson(SALTS_FILE, null);
  const local = salts && salts[fabricTxId];
  if (!local || !local.salt || !local.record) throw new Error(`HCS message exists, but no local record/salt was found for ${fabricTxId} in salts.json.`);
  const record = overrideFile ? JSON.parse(fs.readFileSync(overrideFile, 'utf8')) : local.record;
  if (found.message.recordId !== local.recordId) throw new Error(`Record ID mismatch: local=${local.recordId}, HCS=${found.message.recordId}`);
  const result = verifyRecord(record, local.salt, found.message.hash);
  console.log(`Record ID         : ${found.message.recordId}`);
  console.log(`HCS sequence      : ${found.sequenceNumber}`);
  console.log(`Consensus time    : ${found.consensusTimestamp}`);
  console.log(`HCS public hash   : ${result.publicHash}`);
  console.log(`Recomputed hash   : ${result.calculatedHash}`);
  if (result.valid) {
    console.log('MATCH: record + private salt produce the hash anchored on Hedera.');
  } else {
    console.error('MISMATCH: the supplied record and salt do not match the HCS commitment.');
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(`R3 CHECK ERROR: ${error.message}`);
  process.exitCode = 1;
});
