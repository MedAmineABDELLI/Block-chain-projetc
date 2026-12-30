'use strict';
// Cree le topic HCS avec une submit key : seul son detenteur peut publier
const { TopicCreateTransaction } = require('@hiero-ledger/sdk');
const { TOPIC_FILE, HASHSCAN, loadClient, readJson, writeJson } = require('./lib/common');

async function main() {
  const existing = readJson(TOPIC_FILE, null);
  if (existing) {
    console.log('Topic deja cree : ' + existing.topicId + ' (supprimer topic.json pour en creer un autre)');
    return;
  }
  const { client, key } = loadClient();
  try {
    const response = await new TopicCreateTransaction()
      .setTopicMemo('D4 clinical-trial integrity')
      .setSubmitKey(key.publicKey)
      .execute(client);
    const receipt = await response.getReceipt(client);
    const id = receipt.topicId.toString();
    writeJson(TOPIC_FILE, { topicId: id, createTxId: response.transactionId.toString() });
    console.log('Topic cree : ' + id);
    console.log(HASHSCAN + '/topic/' + id);
  } finally {
    client.close();
  }
}

main().catch((e) => { console.error(e.message); process.exitCode = 1; });
