# D4 - Hedera part (R2)

The hashes of the trial protocol are published on a Hedera Consensus Service (HCS) topic on testnet.
Only `{recordId, fabricTxId, sha256(record || salt)}` is public. Salts stay in `salts.json`.

## Setup

1. Install Node.js 20 or later.
2. Create a testnet account on https://portal.hedera.com.
3. In this folder:

```bash
npm install
cp .env.example .env     # then fill OPERATOR_ID and OPERATOR_KEY (DER format)
```

## Run

```bash
npm run topic                       # creates the topic with a submit key -> topic.json
npm run publish-records             # publishes fabric/historique_T134335.json
node publish.js path/to/history.json   # or another trial's history
npm run read                        # reads the topic back from the mirror node
```

## Files

| File | Content | Commit? |
|---|---|---|
| `.env` | account private key | never |
| `salts.json` | salts and records | never |
| `topic.json` | topic ID | yes |
| `anchors.json` | sequence numbers, consensus timestamps, HashScan links | yes |

## The record that is hashed

The protocol state returned by Fabric (`value` in `GetProtocolHistory`), written as JSON with sorted keys,
followed by the salt (hex). See `lib/common.js`.

## For the link script (R3)

`anchorRecord(client, topicId, {recordId, fabricTxId, record})` in `lib/anchor.js` publishes one record.
To check it: `saltedHash(record, salt) === hash` found on the topic.

## Limit

`GetProtocolHistory` does not contain `datasetHash` or `reportHash` (they are stored under `LOCK_` and `RESULT_`),
so these two values are not covered by the published hashes.

## Publish a new trial step by step

After each Fabric step (register, start recruiting, lock, publish), on the Fabric machine:

```bash
q -c '{"function":"GetProtocolHistory","Args":["T002"]}' > history_T002.json
node publish.js history_T002.json     # already published steps are skipped
```

## Notes

- `npm audit` reports warnings in dependencies of the official SDK. Do not run `npm audit fix --force`: it installs an older SDK.
- If publishing hangs, the network may block the Hedera node ports (50211 / 50212). Try another connection.
