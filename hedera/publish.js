'use strict';
// Usage : node publish.js [historique.json]
// Le fichier est la sortie de GetProtocolHistory (R1)
const path = require('path');
const fs = require('fs');
const { ROOT, loadClient, topicId } = require('./lib/common');
const { anchorRecord } = require('./lib/anchor');

async function main() {
  const file = process.argv[2] || path.join(ROOT, '..', 'fabric', 'historique_T134335.json');
  const history = JSON.parse(fs.readFileSync(file, 'utf8'))
    .filter((e) => !e.isDelete)
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp)); // plus ancien d'abord

  const topic = topicId();
  const { client } = loadClient();
  try {
    for (const entry of history) {
      const a = await anchorRecord(client, topic, {
        recordId: entry.value.trialId + '/' + entry.value.status,
        fabricTxId: entry.txId,
        record: entry.value
      });
      console.log((a.skipped ? 'deja publie ' : 'publie      ') + a.recordId +
        '  seq=' + a.sequenceNumber + '  consensus=' + a.consensusTimestamp);
      console.log('            hash=' + a.hash);
      console.log('            ' + a.hashscan);
    }
  } finally {
    client.close();
  }
}

main().catch((e) => { console.error(e.message); process.exitCode = 1; });
