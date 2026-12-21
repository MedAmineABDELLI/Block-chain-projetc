# D4 - Commandes Fabric (R1)

## Prerequis
- Copier fabric/d4-trial/ dans ~/fabric/fabric-samples/
- Copier fabric/test-network-scripts/* dans ~/fabric/fabric-samples/test-network/

## 0. Demarrer le reseau
cd ~/fabric/fabric-samples/test-network
./network.sh down
./network.sh up createChannel

## 1. Deployer le chaincode D4
./network.sh deployCC -ccn trial -ccp ../d4-trial/chaincode -ccl javascript -cccg ../d4-trial/collections_config.json

## 2. Charger l'identite Org1 et les raccourcis
source env_org1.sh
source d4_helpers.sh

## 3. Scenario
# Test 1 : enregistrer le protocole
PH=$(echo -n "Protocole T001 v1 - critere principal : survie globale" | sha256sum | cut -d' ' -f1)
inv_both -c "{\"function\":\"RegisterProtocol\",\"Args\":[\"T001\",\"$PH\",\"overall_survival\"]}"
q -c '{"function":"ReadProtocol","Args":["T001"]}' | jq .

# Test 2 : passer en recrutement
inv_both -c '{"function":"StartRecruiting","Args":["T001"]}'

# Test 3 : plan statistique partage (Org1 + Org2)
SAP=$(echo -n '{"plan":"intention de traiter, log-rank, alpha 0.05"}' | base64 -w0)
inv_both -c '{"function":"SetStatisticalPlan","Args":["T001"]}' --transient "{\"sap\":\"$SAP\"}"
q -c '{"function":"ReadStatisticalPlan","Args":["T001"]}'
q -c '{"function":"GetStatisticalPlanHash","Args":["T001"]}'

# Test 4 : analyse intermediaire privee (Org1 seule)
IA=$(echo -n '{"note":"HR 0.72, p 0.03 - confidentiel"}' | base64 -w0)
inv_org1 -c '{"function":"AddInterimAnalysis","Args":["T001","A1"]}' --transient "{\"analysis\":\"$IA\"}"
q -c '{"function":"ReadInterimAnalysis","Args":["T001","A1"]}'
q -c '{"function":"GetInterimAnalysisHash","Args":["T001","A1"]}'

# Test 6 : observation Org2 (acces refuse, puis hash visible)
source env_org2.sh
q -c '{"function":"ReadInterimAnalysis","Args":["T001","A1"]}'
q -c '{"function":"GetInterimAnalysisHash","Args":["T001","A1"]}'
q -c '{"function":"ReadStatisticalPlan","Args":["T001"]}'
echo -n '{"note":"HR 0.72, p 0.03 - confidentiel"}' | sha256sum

# Retour Org1 : verrouillage et regles metier
source env_org1.sh
DH=$(echo -n "dataset T001 final" | sha256sum | cut -d' ' -f1)
inv_both -c "{\"function\":\"LockData\",\"Args\":[\"T001\",\"$DH\"]}"
inv_both -c '{"function":"AmendProtocol","Args":["T001","nouveauhash","progression_free_survival"]}'
peer channel getinfo -c mychannel 2>&1 | grep height
inv_both -c '{"function":"PublishResult","Args":["T001","hashrapport","progression_free_survival"]}'
peer channel getinfo -c mychannel 2>&1 | grep height
inv_both -c '{"function":"PublishResult","Args":["T001","hashrapport","overall_survival"]}'

# Historique
q -c '{"function":"GetProtocolHistory","Args":["T001"]}' | jq '.[] | {tx: .txId[0:8], date: .timestamp, status: .value.status}'

## 4. Arreter
./network.sh down
