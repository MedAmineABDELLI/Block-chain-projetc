# D4 - Commandes Fabric (R1)

Ce fichier explique comment installer Fabric, déployer le chaincode `trial` et rejouer le scénario de test de l'équipe D4.

## Pré-requis

- Une machine **Linux** (Ubuntu recommandé), avec au moins 4 Go de RAM pour Fabric.
- Docker, Docker Compose v2, `jq`, Git et Node.js 20.
- Ton utilisateur doit pouvoir lancer Docker sans `sudo` :

```bash
sudo usermod -aG docker $USER
```

Puis ferme et rouvre ta session.

## 1. Installation de Fabric (une seule fois)

```bash
mkdir -p ~/fabric && cd ~/fabric
curl -sSLO https://raw.githubusercontent.com/hyperledger/fabric/main/scripts/install-fabric.sh
chmod +x install-fabric.sh
./install-fabric.sh -f 3.1.4 docker samples binary
docker pull hyperledger/fabric-nodeenv:2.5
echo 'export PATH=$PATH:$HOME/fabric/fabric-samples/bin' >> ~/.bashrc
source ~/.bashrc
peer version
```

- `-f 3.1.4` fixe la version de Fabric (sans cette option, le script installe la 2.5).
- `docker pull ...nodeenv:2.5` est **indispensable** pour un chaincode Node.js : sans lui, `deployCC` échoue avec « No such image: fabric-nodeenv:2.5 ».
- Si ton terminal utilise zsh (Kali), remplace `~/.bashrc` par `~/.zshrc`.
- `peer version` doit afficher `v3.1.4`.

## 2. Récupérer le dépôt et copier les fichiers

```bash
git clone https://github.com/MedAmineABDELLI/Block-chain-projetc.git
cd Block-chain-projetc
cp -r fabric/d4-trial ~/fabric/fabric-samples/
cp fabric/test-network-scripts/* ~/fabric/fabric-samples/test-network/
```

## 3. Démarrer le réseau et déployer le chaincode

```bash
cd ~/fabric/fabric-samples/test-network
./network.sh down
./network.sh up createChannel
./network.sh deployCC -ccn trial -ccp ../d4-trial/chaincode -ccl javascript -cccg ../d4-trial/collections_config.json
```

À la fin, tu dois lire `Committed chaincode definition for chaincode 'trial'` avec `Approvals: [Org1MSP: true, Org2MSP: true]`.

## 4. Option rapide : rejouer tout le scénario avec le script de démo

```bash
cd ~/fabric/fabric-samples/test-network
bash demo_d4.sh 2>&1 | tee resultats.txt
```

Le script crée un essai à l'identifiant unique, donc on peut le relancer autant de fois que l'on veut. Le résultat attendu est dans `fabric/resultats_tests_D4.txt`.

## 5. Scénario pas à pas

Charge d'abord l'identité d'Org1 et les raccourcis (`inv_both`, `inv_org1`, `q`) :

```bash
cd ~/fabric/fabric-samples/test-network
source env_org1.sh
source d4_helpers.sh
```

**Test 1 : enregistrer le protocole**

```bash
PH=$(echo -n "Protocole T001 v1 - critere principal : survie globale" | sha256sum | cut -d' ' -f1)
inv_both -c "{\"function\":\"RegisterProtocol\",\"Args\":[\"T001\",\"$PH\",\"overall_survival\"]}"
q -c '{"function":"ReadProtocol","Args":["T001"]}' | jq .
```

**Test 2 : passer en recrutement**

```bash
inv_both -c '{"function":"StartRecruiting","Args":["T001"]}'
```

**Test 3 : plan statistique partagé (Org1 + Org2), via la transient map**

```bash
SAP=$(echo -n '{"plan":"intention de traiter, log-rank, alpha 0.05"}' | base64 -w0)
inv_both -c '{"function":"SetStatisticalPlan","Args":["T001"]}' --transient "{\"sap\":\"$SAP\"}"
q -c '{"function":"ReadStatisticalPlan","Args":["T001"]}'
q -c '{"function":"GetStatisticalPlanHash","Args":["T001"]}'
```

**Test 4 : analyse intermédiaire privée (Org1 seule)**

```bash
IA=$(echo -n '{"note":"HR 0.72, p 0.03 - confidentiel"}' | base64 -w0)
inv_org1 -c '{"function":"AddInterimAnalysis","Args":["T001","A1"]}' --transient "{\"analysis\":\"$IA\"}"
q -c '{"function":"ReadInterimAnalysis","Args":["T001","A1"]}'
q -c '{"function":"GetInterimAnalysisHash","Args":["T001","A1"]}'
```

**Test 5 : observation du track D, Org2 tente de lire la donnée privée d'Org1**

```bash
source env_org2.sh
q -c '{"function":"ReadInterimAnalysis","Args":["T001","A1"]}'
q -c '{"function":"GetInterimAnalysisHash","Args":["T001","A1"]}'
q -c '{"function":"ReadStatisticalPlan","Args":["T001"]}'
echo -n '{"note":"HR 0.72, p 0.03 - confidentiel"}' | sha256sum
```

Résultat attendu : la première lecture est **refusée** (`tx creator does not have read access permission on privatedata`), le hash est visible, et il est identique au `sha256sum` recalculé.

**Test 6 : verrouillage et règles métier**

```bash
source env_org1.sh
DH=$(echo -n "dataset T001 final" | sha256sum | cut -d' ' -f1)
inv_both -c "{\"function\":\"LockData\",\"Args\":[\"T001\",\"$DH\"]}"
inv_both -c '{"function":"AmendProtocol","Args":["T001","nouveauhash","progression_free_survival"]}'
peer channel getinfo -c mychannel 2>&1 | grep height
inv_both -c '{"function":"PublishResult","Args":["T001","hashrapport","progression_free_survival"]}'
peer channel getinfo -c mychannel 2>&1 | grep height
inv_both -c '{"function":"PublishResult","Args":["T001","hashrapport","overall_survival"]}'
```

Résultats attendus : `AmendProtocol` est refusé (« Amendement interdit »), `PublishResult` avec un autre critère est refusé (« Outcome switching détecté »), la hauteur du registre est **identique** avant et après le refus, puis la publication correcte réussit.

**Test 7 : historique**

```bash
q -c '{"function":"GetProtocolHistory","Args":["T001"]}' | jq '.[] | {tx: .txId[0:8], date: .timestamp, status: .value.status}'
```

## 6. Arrêter le réseau

```bash
./network.sh down
```

Cette commande efface le registre : un nouveau lancement repart de zéro.

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| `No such image: hyperledger/fabric-nodeenv:2.5` | Image absente | `docker pull hyperledger/fabric-nodeenv:2.5` |
| `permission denied ... docker.sock` | Utilisateur hors du groupe docker | `sudo usermod -aG docker $USER`, puis reconnexion |
| `Config File "core" Not Found` | Variables d'environnement absentes dans ce terminal | `source env_org1.sh` |
| `Essai deja enregistre` | L'identifiant existe déjà sur ce réseau | Utiliser un autre identifiant, ou `./network.sh down` puis relancer |
| Une lecture échoue juste après une écriture | Le bloc n'est pas encore écrit | Attendre 3 secondes (les raccourcis le font déjà) |
| `endorsement failure during invoke` pour une règle violée | Comportement normal : la règle du chaincode a refusé | Rien à corriger, aucun bloc n'est créé |
