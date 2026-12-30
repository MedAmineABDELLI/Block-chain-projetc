# Fabric–Hedera Integration for Clinical-Trial Integrity
## Architecture

### Integration workflow

```text
       HYPERLEDGER FABRIC
       ------------------

       Clinical Trial
             |
             v
       Chaincode Execution
             |
             v
       Transaction History
             |
             v
       Export History JSON
             |
             |
             v
       R3 INTEGRATION
       ------------------

       link.js
             |
             v
       Read Fabric Records
             |
             v
       Canonical JSON
             |
             v
       SHA-256 + Private Salt
             |
             v
       Generate Commitment
             |
             v
       Publish HCS Message
             |
             v
       HEDERA CONSENSUS SERVICE
       ------------------------

       Public HCS Topic
             |
             v
       Consensus Ordering
             |
             v
       Consensus Timestamp
             |
             v
       Public Hash Commitment


       VERIFICATION
       ------------------

       check.js
             |
             v
       Retrieve HCS Commitment
             |
             v
       Load Original Record
       + Private Salt
             |
             v
       Recompute SHA-256
             |
             v
       Compare Both Hashes
             |
          +--+--+
          |     |
        MATCH  MISMATCH
          |     |
       Integrity Modified
       confirmed record
```

### How the integration works

1. **Fabric transaction:** A clinical-trial event is recorded on Hyperledger Fabric.
2. **History export:** The transaction history is exported into a JSON file.
3. **Canonicalization:** The record is converted into a deterministic JSON representation so that object key ordering does not affect the hash.
4. **Hash generation:** A SHA-256 hash is calculated using the canonical record and a private salt.
5. **HCS publication:** The integration publishes a message containing the record ID, Fabric transaction ID and hash.
6. **Consensus:** Hedera orders the message and assigns it a consensus timestamp and sequence number.
7. **Verification:** The original record and private salt are used to recompute the hash.
8. **Comparison:** If the recomputed hash matches the public HCS hash, the record is consistent with its original commitment. Otherwise, verification fails.

### HCS message format

The public message contains only the following information:

```json
{
  "recordId": "T013055/DATA_LOCKED",
  "fabricTxId": "FABRIC_TRANSACTION_ID",
  "hash": "SHA256_HASH"
}
```

No confidential clinical-trial record or private salt is published to Hedera.

---

## Project Structure

```text
integration/
│
├── lib/
│   ├── common.js       # Shared hashing and canonicalization functions
│   ├── verify.js       # Hash and HCS message verification logic
│   └── anchor.js       # Hedera anchoring functionality
│
├── tests/
│   └── test-r3.js      # Automated integration tests
│
├── evidence/           # Integration and testing evidence
│
├── createTopic.js      # Creates a Hedera HCS topic
├── link.js             # Anchors Fabric records onto Hedera
├── check.js            # Verifies a Fabric transaction commitment
├── read.js             # Reads public messages from the HCS topic
│
├── .env.example        # Example environment configuration
├── .gitignore          # Files excluded from Git
├── package.json        # Dependencies and npm scripts
├── package-lock.json   # Dependency lock file
└── README.md
```

**Important:** `.env`, `salts.json`, `topic.json` and `anchors.json` are local configuration or state files. They should not be published with private credentials or verification secrets.

---

## Technologies and Requirements

### Technologies

- Hyperledger Fabric 3.1.4
- Hedera Consensus Service (HCS)
- Hedera JavaScript SDK (`@hiero-ledger/sdk`)
- Node.js
- JavaScript
- SHA-256
- JSON
- dotenv
- Node.js built-in test runner

### Requirements

- Node.js 20 or later.
- npm.
- A Hedera Testnet account.
- A Hedera Testnet operator ID and private key.
- A configured HCS topic.
- Fabric transaction history exported as JSON when using the anchoring workflow.

---

## Installation and Configuration

### 1. Clone the repository

```bash
git clone https://github.com/MedAmineABDELLI/Block-chain-projetc.git
cd Block-chain-projetc/integration
```

### 2. Install dependencies

```bash
npm ci
```

### 3. Configure Hedera credentials

Create a local `.env` file from the example:

```bash
cp .env.example .env
```

Configure your Hedera Testnet credentials in `.env`:

```env
OPERATOR_ID=YOUR_HEDERA_ACCOUNT_ID
OPERATOR_KEY=YOUR_HEDERA_PRIVATE_KEY
```

### 4. Create or configure an HCS topic

To create a new topic:

```bash
npm run topic
```

---

## How to Use

All commands below are executed from the `integration/` directory.

### 1. Create a Hedera topic

```bash
npm run topic
```

Creates a new HCS topic on Hedera Testnet.

### 2. Anchor Fabric transaction history

First, export the required Fabric transaction history into a JSON file.

Then execute:

```bash
npm run link -- history.json
```

Replace `history.json` with the path to your exported Fabric history file.

The integration:

1. Reads the Fabric records.
2. Canonicalizes each record.
3. Generates a salted SHA-256 hash.
4. Publishes the commitment to the configured HCS topic.
5. Saves the local anchoring and verification information.

### 3. Read HCS messages

```bash
npm run read
```

Reads the public messages associated with the configured Hedera topic.

The output includes information such as:

- HCS topic ID.
- Message sequence number.
- Consensus timestamp.
- Public hash commitment.
- Associated Fabric transaction ID.

### 4. Verify a Fabric transaction

```bash
npm run check -- FABRIC_TRANSACTION_ID
```

Replace `FABRIC_TRANSACTION_ID` with the actual Fabric transaction ID.


Possible outcomes:

- **MATCH:** The recomputed hash is identical to the hash published on Hedera.
- **MISMATCH:** The recomputed hash differs from the public commitment.
- **Verification error:** The required record, salt, or HCS commitment cannot be found or accessed.

### 5. Run automated tests

```bash
npm run test:r3
```

---

## Hashing and Verification Mechanism

The integration uses a salted SHA-256 hash:

```text
HASH = SHA256(CanonicalJSON(record) + salt)
```

### Canonical JSON

Canonicalization ensures that equivalent JSON objects produce the same representation, regardless of their property order.

For example:

```json
{
  "status": "DATA_LOCKED",
  "trialId": "T013055"
}
```

And:

```json
{
  "trialId": "T013055",
  "status": "DATA_LOCKED"
}
```

Both objects produce the same canonical representation.

### Verification

During verification, the integration:

1. Retrieves the corresponding public HCS commitment.
2. Loads the original record.
3. Retrieves its private salt.
4. Recomputes the salted hash.
5. Compares the recomputed hash with the HCS hash.

The verification succeeds only when both hashes are identical.

---

## Integration Results

The integration was tested using clinical trial **T013055**.

Four Fabric lifecycle events were successfully anchored onto Hedera Testnet.

### 1. Anchored events

| Trial event | HCS sequence |
|---|---:|
| REGISTERED | 1 |
| RECRUITING | 2 |
| DATA_LOCKED | 3 |
| RESULTS_PUBLISHED | 4 |

### 2. Public Hedera evidence

**HCS Topic ID:** `0.0.12089748`

**HashScan:** https://hashscan.io/testnet/topic/0.0.12089748

The topic contains the four published commitments.

The messages expose the record identifiers, Fabric transaction IDs and cryptographic hashes, without publishing the confidential trial records or private salts.

### 3. Verification results

All four original records were successfully verified.

| Test case | Expected result | Result |
|---|---|---|
| REGISTERED original record | MATCH | PASS |
| RECRUITING original record | MATCH | PASS |
| DATA_LOCKED original record | MATCH | PASS |
| RESULTS_PUBLISHED original record | MATCH | PASS |
| Modified record | MISMATCH | PASS |

Example successful verification:

```text
Record ID         : T013055/DATA_LOCKED
HCS sequence      : 3
Consensus time    : 1798592194.937783104

HCS public hash   : 959abd67fa7d9b39df624d3b6f35860da75e76a9aedd03dcd3cbd421ba3b5ebe

Recomputed hash   : 959abd67fa7d9b39df624d3b6f35860da75e76a9aedd03dcd3cbd421ba3b5ebe

MATCH: record + private salt produce the hash anchored on Hedera.
```

### 4. Tampering test

A deliberate modification was made to a record by changing its status to `ALTERED`.

The integration recomputed the hash and compared it with the original public HCS commitment.

The result was:

```text
MISMATCH
```

This demonstrates that modifying a record after its commitment has been anchored can be detected during verification.

---

## Automated Testing

The project includes six automated tests implemented using Node.js's built-in test runner.

| # | Test | Expected behavior |
|---|---|---|
| 1 | Canonical JSON | Stable output regardless of key order |
| 2 | Original record | Valid record and salt produce a successful verification |
| 3 | Modified record | Modified record is rejected |
| 4 | Incorrect salt | Incorrect salt is rejected |
| 5 | Valid HCS message | Message is decoded correctly |
| 6 | Malformed HCS message | Invalid message is rejected |

Run the tests:

```bash
npm run test:r3
```

The independent integration folder was tested successfully:

```text
6 tests passed
0 tests failed
```

JavaScript syntax checks were also executed on the integration scripts and supporting modules.

---


## Troubleshooting

| Problem | Possible solution |
|---|---|
| Missing Hedera credentials | Check that `.env` exists and contains valid credentials. |
| `INVALID_SIGNATURE` | Verify that the operator ID and private key correspond to the same Hedera account. |
| Topic not found | Check the configured HCS topic ID. |
| No messages returned | Verify the topic ID and that messages were successfully submitted. |
| `MATCH` not returned | Check the original record, salt and Fabric transaction ID. |
| `MISMATCH` | Check whether the record or salt was modified or whether the wrong verification data was loaded. |
| Missing dependencies | Run `npm ci` from the integration directory. |

---