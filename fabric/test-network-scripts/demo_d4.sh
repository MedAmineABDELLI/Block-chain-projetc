#!/bin/bash
# Demo D4 : rejoue tout le scenario et affiche chaque resultat
cd ~/fabric/fabric-samples/test-network || exit 1
source ./env_org1.sh
source ./d4_helpers.sh
TID="T$(date +%H%M%S)"   # identifiant unique : le script peut etre relance
titre() { echo; echo "=== $1 ==="; }

titre "Essai $TID - enregistrement du protocole (Org1)"
PH=$(echo -n "Protocole $TID v1 - critere principal : survie globale" | sha256sum | cut -d' ' -f1)
echo "hash du protocole : $PH"
inv_both -c "{\"function\":\"RegisterProtocol\",\"Args\":[\"$TID\",\"$PH\",\"overall_survival\"]}"
q -c "{\"function\":\"ReadProtocol\",\"Args\":[\"$TID\"]}" | jq .

titre "Passage en recrutement"
inv_both -c "{\"function\":\"StartRecruiting\",\"Args\":[\"$TID\"]}"

titre "Plan statistique partage (Org1 + Org2), via transient map"
SAP=$(echo -n '{"plan":"intention de traiter, log-rank, alpha 0.05"}' | base64 -w0)
inv_both -c "{\"function\":\"SetStatisticalPlan\",\"Args\":[\"$TID\"]}" --transient "{\"sap\":\"$SAP\"}"
q -c "{\"function\":\"ReadStatisticalPlan\",\"Args\":[\"$TID\"]}"
q -c "{\"function\":\"GetStatisticalPlanHash\",\"Args\":[\"$TID\"]}"

titre "Analyse intermediaire privee (Org1 seule)"
IA=$(echo -n '{"note":"HR 0.72, p 0.03 - confidentiel"}' | base64 -w0)
inv_org1 -c "{\"function\":\"AddInterimAnalysis\",\"Args\":[\"$TID\",\"A1\"]}" --transient "{\"analysis\":\"$IA\"}"
q -c "{\"function\":\"ReadInterimAnalysis\",\"Args\":[\"$TID\",\"A1\"]}"
q -c "{\"function\":\"GetInterimAnalysisHash\",\"Args\":[\"$TID\",\"A1\"]}"

titre "OBSERVATION TRACK D : Org2 tente de lire l'analyse privee d'Org1"
source ./env_org2.sh
q -c "{\"function\":\"ReadInterimAnalysis\",\"Args\":[\"$TID\",\"A1\"]}"
echo "--- Org2 lit le hash (autorise) :"
q -c "{\"function\":\"GetInterimAnalysisHash\",\"Args\":[\"$TID\",\"A1\"]}"
echo "--- hash recalcule a partir du texte connu :"
echo -n '{"note":"HR 0.72, p 0.03 - confidentiel"}' | sha256sum
echo "--- Org2 lit le plan statistique (membre de la collection) :"
q -c "{\"function\":\"ReadStatisticalPlan\",\"Args\":[\"$TID\"]}"

titre "Verrouillage des donnees (Org1)"
source ./env_org1.sh
DH=$(echo -n "dataset $TID final" | sha256sum | cut -d' ' -f1)
inv_both -c "{\"function\":\"LockData\",\"Args\":[\"$TID\",\"$DH\"]}"

titre "Regle 1 : amendement apres verrouillage (doit etre refuse)"
inv_both -c "{\"function\":\"AmendProtocol\",\"Args\":[\"$TID\",\"nouveauhash\",\"progression_free_survival\"]}"

titre "Regle 2 : outcome switching (doit etre refuse, hauteur inchangee)"
peer channel getinfo -c mychannel 2>&1 | grep height
inv_both -c "{\"function\":\"PublishResult\",\"Args\":[\"$TID\",\"hashrapport\",\"progression_free_survival\"]}"
peer channel getinfo -c mychannel 2>&1 | grep height

titre "Publication correcte du resultat"
inv_both -c "{\"function\":\"PublishResult\",\"Args\":[\"$TID\",\"hashrapport\",\"overall_survival\"]}"

titre "Historique du protocole"
q -c "{\"function\":\"GetProtocolHistory\",\"Args\":[\"$TID\"]}" | jq '.[] | {txId, date: .timestamp, status: .value.status}'
