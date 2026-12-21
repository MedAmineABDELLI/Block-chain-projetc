# Fabric + Hedera - Équipe D4 : Clinical-trial integrity (no outcome switching)

## Équipe

| Rôle | Membre |
|---|---|
| R1 - Fabric operator | Abdelli Mohamed El Amin |
| R2 - Hedera operator | Mohamed Bounefla |
| R3 - Integrator & tester | Bouleksa Abderhmen |
| R4 - Analyst & report lead | Meghzili Abderrahmen |

Dépôt : https://github.com/MedAmineABDELLI/Block-chain-projetc

## Le problème

L'*outcome switching* consiste à changer le critère principal d'un essai clinique après avoir vu les données. Pour l'empêcher, le protocole et son critère doivent être enregistrés et horodatés **avant** la publication des résultats.

## Architecture

- **Fabric** (privé, permissionné) : gère la logique métier et le contrôle d'accès entre le promoteur (Org1) et le comité d'éthique / régulateur (Org2).
- **Hedera** (public) : apporte un horodatage indépendant. On n'y publie que des **hashes salés**, jamais de données sensibles.
- **Script de lien** (R3) : après chaque transaction Fabric, il publie `{fabricTxId, sha256(record)}` sur un topic HCS. Un script de vérification recalcule le hash et le compare.

## Ce qui est fait : partie Fabric (R1)

- [x] Environnement : Kali sous VirtualBox, Docker, Compose, jq, Node.js, Fabric 3.1.4
- [x] Réseau de test : Org1, Org2, un orderer (Raft), canal `mychannel`
- [x] Exemple officiel `asset-transfer-basic` : création, lecture, modification d'assets
- [x] Chaincode D4 `trial` (JavaScript) avec cycle de vie et règles métier
- [x] Deux collections privées et passage des données sensibles par la transient map
- [x] Observation du track D (Org2 refusée sur la donnée privée d'Org1)
- [x] Historique du protocole (`GetHistoryForKey`)
- [x] Script de démo `demo_d4.sh` et sortie enregistrée dans `fabric/resultats_tests_D4.txt`

### Le chaincode `trial`

Cycle de vie : `REGISTERED → RECRUITING → DATA_LOCKED → RESULTS_PUBLISHED`

| Fonction | Qui | Règle |
|---|---|---|
| `RegisterProtocol` | Org1 | Crée le protocole (hash du texte et critère principal) |
| `StartRecruiting` | Org1 | `REGISTERED → RECRUITING` |
| `AmendProtocol` | Org1 | **Règle 1** : refusée à partir de `DATA_LOCKED` |
| `LockData` | Org1 | `RECRUITING → DATA_LOCKED`, enregistre le hash du jeu de données |
| `PublishResult` | Org1 | **Règle 2** : le critère publié doit être identique à celui du protocole |
| `ReadProtocol`, `GetProtocolHistory` | Tous | Lecture et historique |
| `SetStatisticalPlan`, `ReadStatisticalPlan` | Org1 écrit, Org1 + Org2 lisent | Collection `collectionStatPlan` |
| `AddInterimAnalysis`, `ReadInterimAnalysis` | Org1 seule | Collection `collectionInterimAnalyses` |
| `Get...Hash` | Tous | Hash d'une donnée privée, visible par les membres du canal |

### Résultats

- Une règle violée est refusée **à l'endorsement** : aucun bloc n'est créé (hauteur du registre identique avant et après le refus).
- **Observation du track D** : Org2 ne peut pas lire l'analyse privée d'Org1 (`tx creator does not have read access permission on privatedata`), mais peut lire son hash et le comparer au `sha256` d'un texte connu : l'intégrité est vérifiable sans accès au contenu.
- Preuve complète : `fabric/resultats_tests_D4.txt`.

### Exemple de référence (essai `T134335`)

Hash du protocole : `123534694c5185796e820524000f1f8fe581839c1a88a830c2e5a45fba9959fc`

| Étape | txId |
|---|---|
| REGISTERED | `834197039c5973b547e655818a0e75d19479aaf3d17043422f45707575a1a50e` |
| RECRUITING | `6491c4b692367734bf9a47eb51378d60d4b7572616ecba5d1420395fb005efbe` |
| DATA_LOCKED | `acb86a98e6d2d6f2d997973345e65428bf1c4230b10f25ff5e4d9fc69ddc55d5` |
| RESULTS_PUBLISHED | `b4d56e27f5bef64775e0999acb4d966f178e17332d103daff6b5e6b7d28611aa` |

## Contenu du dépôt

- `fabric/d4-trial/` : chaincode et définition des collections
- `fabric/test-network-scripts/` : environnements Org1/Org2, raccourcis, `demo_d4.sh`
- `fabric/COMMANDES.md` : installation et scénario pas à pas
- `fabric/resultats_tests_D4.txt` : sortie de la démo
- `fabric/historique_T134335.json` : txId et enregistrement complet de chaque étape (entrée du script de lien)

## Ce qui reste à faire

- [ ] **R2** : compte testnet Hedera, topic HCS avec clé de soumission, publication de hashes salés, lecture via mirror node et HashScan
- [ ] **R3** : script de lien, script de vérification, cas de test, observation côté Hedera
- [ ] **R4** : schéma d'architecture, tableau Fabric vs Hedera, rapport de 4 à 6 pages, script de la démo
- [ ] **Tous** : décider ce qu'est le « record » à hasher, préparer la démo (4 minutes), réviser les 8 concepts du guide
- [ ] **Avant l'évaluation** : prévenir l'enseignant que l'équipe est prête ; rapport à rendre 24 h avant la session 3

## Limites

- Un seul orderer : pas de tolérance aux pannes.
- Les tentatives refusées ne sont pas écrites dans la chaîne, donc absentes de l'historique.
- Un hash de texte court peut être deviné : en production, il faut un **salt**.
- Le lien prouve qu'un enregistrement existait **à une date donnée**, pas que son contenu est **vrai**.

---

# للفريق (بالدارجة) : واش درنا وواش بقى

## واش درنا في Fabric

- نصّبنا Fabric 3.1.4 في VM ديال Kali.
- دِرنا réseau فيه Org1 (promoteur) و Org2 (comité d'éthique) و orderer واحد.
- كتبنا chaincode اسمو `trial` فيه الحالات: `REGISTERED` ثم `RECRUITING` ثم `DATA_LOCKED` ثم `RESULTS_PUBLISHED`.
- فيه جوج قواعد: ما تقدرش تبدّل protocol من بعد `DATA_LOCKED`، والـ endpoint اللي تنشرو في النتيجة لازم يكون هو نفسو اللي في protocol.
- الداتا الحساسة تتخبى في collections privées، وفي الـ blockchain يبقى غير الـ hash.
- جرّبنا كلش وسجّلنا النتيجة في `fabric/resultats_tests_D4.txt`.

## كيفاش تحصلو على الكود

```bash
git clone https://github.com/MedAmineABDELLI/Block-chain-projetc.git
cd Block-chain-projetc
ls
cat fabric/COMMANDES.md
```

## R2 : Hedera operator

- دير compte على **testnet** ديال Hedera (من Developer Portal ولا من faucet).
- نصّب Node.js وبعدها: `npm install @hiero-ledger/sdk`
- دير **topic في HCS** مع **submit key** (يعني غير نتا اللي تقدر تكتب فيه).
- انشر فيه الـ hashes: `sha256(record + salt)` مع ID ديال record. الـ **salt يبقى عندك** وما تنشروش.
- اقرا الرسائل من **mirror node** ولا من **HashScan**، وسجّل الـ topic ID والـ transaction IDs باش تحطهم في التقرير.
- لازم تفهم: hashgraph و consensus timestamp و mirror node و les frais.

## R3 : integrator و tester (اللي عندو Ubuntu)

- **script de lien**: بعد كل transaction في Fabric، يبعث `{fabricTxId, sha256(record)}` لـ topic ديال HCS.
- **script de vérification**: يعاود يحسب الـ hash ويقارنو بالـ hash اللي في Hedera.
- **test**: بدّل octet واحد في record، والتحقق لازم يفشل.
- **observation Hedera**: واش يقدر يشوف أي واحد في topic (sequence number، timestamp، الـ message، الحساب اللي بعث).
- تقدر تبدا من `fabric/historique_T134335.json` **بلا ما تشغّل Fabric**.
- إذا حبيت تشغّل Fabric في Ubuntu، اتبع `fabric/COMMANDES.md` (الأقسام 1 و 2 و 3).
- **مهم**: لازم تتفقو بين R1 و R3 واش هو الـ "record" اللي نديرو عليه hash (نفس نص JSON من الجهتين، بنفس الترتيب ونفس المسافات).

## R4 : التقرير

- schéma d'architecture و tableau Fabric vs Hedera.
- rapport من 4 لـ 6 صفحات (بالفرنسية ولا بالإنجليزية).
- scénario ديال la démo (4 دقايق).

## الكل

- كل واحد لازم يفهم المشروع كامل ويقدر يدير la démo، لأن اللي يدير la démo يتسحب بالقرعة.
- لازم تراجعو 8 مفاهيم أساسية (في guide).
- قبل التقييم لازم تعلمو الأستاذ بلي واجدين.
- rapport يتسلّم 24 ساعة قبل session 3.
