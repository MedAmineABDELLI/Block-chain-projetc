inv_both() {
  peer chaincode invoke -o localhost:7050 --ordererTLSHostnameOverride orderer.example.com --tls --cafile $ORDERER_CA -C mychannel -n trial --peerAddresses localhost:7051 --tlsRootCertFiles $ORG1_TLS --peerAddresses localhost:9051 --tlsRootCertFiles $ORG2_TLS "$@" 2>&1 | grep -E "successful|Error"
  sleep 3
}
inv_org1() {
  peer chaincode invoke -o localhost:7050 --ordererTLSHostnameOverride orderer.example.com --tls --cafile $ORDERER_CA -C mychannel -n trial --peerAddresses localhost:7051 --tlsRootCertFiles $ORG1_TLS "$@" 2>&1 | grep -E "successful|Error"
  sleep 3
}
q() {
  peer chaincode query -C mychannel -n trial "$@" 2>/tmp/q.err
  if [ $? -ne 0 ]; then grep -E "Error" /tmp/q.err | head -3 >&2; fi
}
