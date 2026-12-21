# Fabric + Hedera - Team D4: Clinical-trial integrity (no outcome switching)

## Team

| Role | Member |
|---|---|
| R1 - Fabric operator | Abdelli Mohamed El Amin |
| R2 - Hedera operator | Mohamed Bounefla |
| R3 - Integrator & tester | Bouleksa Abderhmen |
| R4 - Analyst & report lead | Meghzili Abderrahmen |

Repository: https://github.com/MedAmineABDELLI/Block-chain-projetc

## The problem

*Outcome switching* means changing the primary endpoint of a clinical trial after the data has been seen. To prevent it, the protocol and its primary endpoint must be recorded and timestamped **before** the results are published.

## Architecture

- **Fabric** (private, permissioned): business logic and access control between the trial sponsor (Org1) and the ethics committee / regulator (Org2).
- **Hedera** (public): independent timestamping. Only **salted hashes** are published there, never sensitive data.
- **Link script** (R3): after each Fabric transaction, it publishes `{fabricTxId, sha256(record)}` to an HCS topic. A check script recomputes the hash and compares it.

## Done: Fabric part (R1)

- [x] Environment: Kali on VirtualBox, Docker, Compose, jq, Node.js, Fabric 3.1.4
- [x] Test network: Org1, Org2, one orderer (Raft), channel `mychannel`
- [x] Official sample `asset-transfer-basic`: create, read and update assets
- [x] D4 chaincode `trial` (JavaScript) with a lifecycle and business rules
- [x] Two private data collections, with sensitive data passed through the transient map
- [x] Track D observation (Org2 denied access to Org1's private data)
- [x] Protocol history (`GetHistoryForKey`)
- [x] Demo script `demo_d4.sh` and its output saved in `fabric/resultats_tests_D4.txt`

### The `trial` chaincode

Lifecycle: `REGISTERED → RECRUITING → DATA_LOCKED → RESULTS_PUBLISHED`

| Function | Who | Rule |
|---|---|---|
| `RegisterProtocol` | Org1 | Creates the protocol (hash of the text and primary endpoint) |
| `StartRecruiting` | Org1 | `REGISTERED → RECRUITING` |
| `AmendProtocol` | Org1 | **Rule 1**: refused from `DATA_LOCKED` onward |
| `LockData` | Org1 | `RECRUITING → DATA_LOCKED`, stores the dataset hash |
| `PublishResult` | Org1 | **Rule 2**: the reported endpoint must match the one in the protocol |
| `ReadProtocol`, `GetProtocolHistory` | Everyone | Read and history |
| `SetStatisticalPlan`, `ReadStatisticalPlan` | Org1 writes, Org1 + Org2 read | Collection `collectionStatPlan` |
| `AddInterimAnalysis`, `ReadInterimAnalysis` | Org1 only | Collection `collectionInterimAnalyses` |
| `Get...Hash` | Everyone | Hash of a private data item, visible to all channel members |

### Results

- A violated rule is refused **at the endorsement step**: no block is created (the ledger height is the same before and after the refusal).
- **Track D observation**: Org2 cannot read Org1's private analysis (`tx creator does not have read access permission on privatedata`), but can read its hash and compare it with the `sha256` of a known text. Integrity can be checked without access to the content.
- Full evidence: `fabric/resultats_tests_D4.txt`.

### Reference example (trial `T134335`)

Protocol hash: `123534694c5185796e820524000f1f8fe581839c1a88a830c2e5a45fba9959fc`

| Step | txId |
|---|---|
| REGISTERED | `834197039c5973b547e655818a0e75d19479aaf3d17043422f45707575a1a50e` |
| RECRUITING | `6491c4b692367734bf9a47eb51378d60d4b7572616ecba5d1420395fb005efbe` |
| DATA_LOCKED | `acb86a98e6d2d6f2d997973345e65428bf1c4230b10f25ff5e4d9fc69ddc55d5` |
| RESULTS_PUBLISHED | `b4d56e27f5bef64775e0999acb4d966f178e17332d103daff6b5e6b7d28611aa` |

## Repository contents

- `fabric/d4-trial/`: chaincode and collection definitions
- `fabric/test-network-scripts/`: Org1/Org2 environments, shortcuts, `demo_d4.sh`
- `fabric/COMMANDES.md`: installation and step-by-step scenario
- `fabric/resultats_tests_D4.txt`: output of the demo
- `fabric/historique_T134335.json`: txId and full record of each step (input for the link script)

## To do

- [ ] **R2**: Hedera testnet account, HCS topic with a submit key, publish salted hashes, read them back through the mirror node and HashScan
- [ ] **R3**: link script, check script, test cases, Hedera-side observation
- [ ] **R4**: architecture diagram, Fabric vs Hedera table, 4 to 6 page report, demo script
- [ ] **Everyone**: agree on what the "record" to hash is, prepare the 4-minute demo, review the 8 core concepts of the guide
- [ ] **Before the evaluation**: tell the instructor the team is ready; the report is due 24 hours before session 3

## Limitations

- A single orderer: no fault tolerance.
- Refused attempts are never written to the chain, so they do not appear in the history.
- A hash of a short text can be guessed: in production, a **salt** is required.
- The link proves that a record existed **at a given time**, not that its content is **true**.

مو الأستاذ بلي واجدين.
- rapport يتسلّم 24 ساعة قبل session 3.
