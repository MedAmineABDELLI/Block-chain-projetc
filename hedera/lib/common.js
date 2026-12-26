'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const { Client, PrivateKey, AccountId } = require('@hiero-ledger/sdk');

const ROOT = path.join(__dirname, '..');
const TOPIC_FILE = path.join(ROOT, 'topic.json');
const MIRROR = process.env.MIRROR_URL || 'https://testnet.mirrornode.hedera.com';
const HASHSCAN = 'https://hashscan.io/testnet';

function parseKey(text) {
  const s = text.trim();
  if (s.startsWith('30')) return PrivateKey.fromStringDer(s);
  if (s.startsWith('0x')) return PrivateKey.fromStringECDSA(s);
  throw new Error('OPERATOR_KEY : utiliser la cle au format DER (302... ou 303...)');
}

function loadClient() {
  const { OPERATOR_ID, OPERATOR_KEY } = process.env;
  if (!OPERATOR_ID || !OPERATOR_KEY) {
    throw new Error('OPERATOR_ID et OPERATOR_KEY manquants : copier .env.example en .env');
  }
  const key = parseKey(OPERATOR_KEY);
  const client = Client.forTestnet().setOperator(AccountId.fromString(OPERATOR_ID), key);
  return { client, key };
}

function readJson(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
}

// JSON avec les cles triees : le meme record donne toujours le meme texte
function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value !== null && typeof value === 'object') {
    return '{' + Object.keys(value).sort()
      .map((k) => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
  }
  return JSON.stringify(value);
}

// sha256(record || salt)
function saltedHash(record, salt) {
  return crypto.createHash('sha256').update(canonical(record) + salt, 'utf8').digest('hex');
}

function topicId() {
  const t = readJson(TOPIC_FILE, null);
  if (!t) throw new Error('Pas de topic : lancer d\'abord "npm run topic"');
  return t.topicId;
}

module.exports = {
  ROOT, TOPIC_FILE, MIRROR, HASHSCAN,
  loadClient, readJson, writeJson, canonical, saltedHash, topicId
};
