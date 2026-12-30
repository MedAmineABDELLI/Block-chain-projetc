'use strict';
// R3: anchor committed Fabric protocol-history records on Hedera HCS.
// Usage: node link.js <fabric-history.json> [fabricTxId]
const fs = require('fs');
const path = require('path');
const { ROOT, loadClient, topicId } = require('./lib/common');
const { anchorRecord } = require('./lib/anchor');

function readHistory(file) {
  const raw = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').trim();
  const history = JSON.parse(raw);
  if (!Array.isArray(history)) throw new Error('Input must be a JSON array returned by GetProtocolHistory.');
  return history
    .filter((entry) => entry && !entry.isDelete && entry.value && entry.txId && entry.value.trialId && entry.value.status)
    .sort((a, b) => String(a.timestamp || '').localeCompare(String(b.timestamp || '')));
}

async function main() {
  const file = process.argv[2] || path.join(ROOT, '..', 'fabric', 'historique_T134335.json');
  const wantedTxId = process.argv[3];
  if (!fs.existsSync(file)) throw new Error(`Fabric history file not found: ${file}`);
  let entries = readHistory(file);
  if (wantedTxId) entries = entries.filter((entry) => entry.txId === wantedTxId);
  if (wantedTxId && entries.length === 0) throw new Error(`Fabric transaction ${wantedTxId} was not found in ${file}`);
  if (entries.length === 0) throw new Error('No valid, non-deleted Fabric history entries found.');

  const topic = topicId();
  const { client } = loadClient();
  let failures = 0;
  try {
    for (const entry of entries) {
      const result = await anchorRecord(client, topic, {
        recordId: `${entry.value.trialId}/${entry.value.status}`,
        fabricTxId: entry.txId,
        record: entry.value
      });
      console.log(`${result.skipped ? 'ALREADY ANCHORED' : 'ANCHORED'} ${result.recordId}`);
      console.log(`  Fabric tx : ${result.fabricTxId}`);
      console.log(`  HCS seq   : ${result.sequenceNumber}`);
      console.log(`  Consensus : ${result.consensusTimestamp}`);
      console.log(`  Hash      : ${result.hash}`);
      console.log(`  HashScan  : ${result.hashscan}`);
    }
  } catch (error) {
    failures++;
    throw error;
  } finally {
    client.close();
  }
  if (failures) process.exitCode = 1;
}

main().catch((error) => {
  console.error(`R3 LINK FAILED: ${error.message}`);
  process.exitCode = 1;
});
