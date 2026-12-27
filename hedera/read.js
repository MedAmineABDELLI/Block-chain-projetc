'use strict';
// Lit le topic via le mirror node, sans aucun compte : c'est ce que tout le monde voit
const { MIRROR, HASHSCAN, topicId } = require('./lib/common');

async function get(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('Mirror node ' + r.status + ' : ' + url);
  return r.json();
}

function toIso(ts) {
  const [s, n] = ts.split('.');
  return new Date(Number(s) * 1000).toISOString().replace('.000Z', '.' + n + 'Z');
}

async function main() {
  const topic = process.argv[2] || topicId();
  const info = await get(MIRROR + '/api/v1/topics/' + topic);
  console.log('Topic      : ' + topic);
  console.log('Memo       : ' + info.memo);
  console.log('Submit key : ' + (info.submit_key ? info.submit_key.key : 'aucune'));
  console.log('HashScan   : ' + HASHSCAN + '/topic/' + topic);

  let next = '/api/v1/topics/' + topic + '/messages?order=asc&limit=100';
  let count = 0;
  while (next) {
    const page = await get(MIRROR + next);
    for (const m of page.messages) {
      count++;
      console.log('\n#' + m.sequence_number + '  ' + toIso(m.consensus_timestamp) +
        '  (' + m.consensus_timestamp + ')');
      console.log('  payeur       : ' + m.payer_account_id);
      console.log('  running hash : ' + m.running_hash);
      console.log('  message      : ' + Buffer.from(m.message, 'base64').toString('utf8'));
    }
    next = page.links && page.links.next;
  }
  console.log('\n' + count + ' message(s). Aucune donnee de l\'essai n\'est visible, seulement des hashes.');
}

main().catch((e) => { console.error(e.message); process.exitCode = 1; });
