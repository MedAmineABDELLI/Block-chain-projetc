'use strict';
// Publie un record sur le topic. Reutilisable par le script de liaison (R3).
const path = require('path');
const crypto = require('crypto');
const { TopicMessageSubmitTransaction } = require('@hiero-ledger/sdk');
const { ROOT, HASHSCAN, readJson, writeJson, saltedHash } = require('./common');

const SALTS_FILE = path.join(ROOT, 'salts.json');     // prive, reste chez le promoteur
const ANCHORS_FILE = path.join(ROOT, 'anchors.json'); // preuves publiques

async function anchorRecord(client, topic, { recordId, fabricTxId, record }) {
  const anchors = readJson(ANCHORS_FILE, []);
  const done = anchors.find((a) => a.topicId === topic && a.fabricTxId === fabricTxId);
  if (done) return { ...done, skipped: true };

  // Le sel est enregistre AVANT l'envoi pour ne jamais le perdre
  const salts = readJson(SALTS_FILE, {});
  if (!salts[fabricTxId]) {
    salts[fabricTxId] = { recordId, salt: crypto.randomBytes(32).toString('hex'), record };
    writeJson(SALTS_FILE, salts);
  }
  const hash = saltedHash(record, salts[fabricTxId].salt);

  // Seuls l'identifiant, le txId Fabric et le hash sont publics
  const message = JSON.stringify({ recordId, fabricTxId, hash });
  if (Buffer.byteLength(message) > 1024) throw new Error('Message de plus de 1 KiB');

  const response = await new TopicMessageSubmitTransaction()
    .setTopicId(topic)
    .setMessage(message)
    .execute(client);
  const txRecord = await response.getRecord(client);

  const anchor = {
    topicId: topic,
    recordId,
    fabricTxId,
    hash,
    sequenceNumber: Number(txRecord.receipt.topicSequenceNumber.toString()),
    consensusTimestamp: txRecord.consensusTimestamp.toString(),
    hederaTxId: response.transactionId.toString()
  };
  anchor.hashscan = HASHSCAN + '/transaction/' + anchor.consensusTimestamp;
  anchors.push(anchor);
  writeJson(ANCHORS_FILE, anchors);
  return anchor;
}

module.exports = { anchorRecord };
