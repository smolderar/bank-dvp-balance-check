#!/usr/bin/env bash
# Bank A (node A) sells 10 test bonds (ERC-1155) to Bank B (node B) for 1,000 test cash (an Enygma token), with the official Hardhat tasks.
set -uo pipefail
source "$GITHUB_WORKSPACE/local/lib.sh"

# 1. Both tokens: deploy on the bank's own chain, register, approve there, submit to the hub, approve on the hub.
CASH=$(task cash-1-deploy tokens:enygma:deploy --pn B --name TestCash --symbol TCASH | grep -i 'deployed at' | addr)
BOND=$(task bond-1-deploy dvp:erc1155:deploy --pn A --uri test://bond --name TBOND | grep -i 'deployed at' | addr)
task cash-2-register tokens:register --pn B --token-address "$CASH"
task bond-2-register tokens:register --pn A --token-address "$BOND"
task bond-3-approve tokens:approve-all-pn --pn A
task cash-3-approve tokens:approve-all-pn --pn B
task cash-4-submit submitTokenToHub --pn B --token-address "$CASH"
task bond-4-submit submitTokenToHub --pn A --token-address "$BOND"
RC=$(resource TCASH); RB=$(resource TBOND)
step "resource ids: cash ${RC:-none} bond ${RB:-none}"
[ -n "$RC" ] && [ -n "$RB" ] || exit 1
inside contracts sh -c "echo TOKEN_TCASH_RESOURCE_ID=$RC >> .env; echo TOKEN_TBOND_RESOURCE_ID=$RB >> .env"
task cash-5-hub tokens:approve-hub --symbol TCASH
task bond-5-hub tokens:approve-hub --symbol TBOND
sleep 120
task statuses-bond tokens:statuses --pn A --token-address "$BOND"
task statuses-cash tokens:statuses --pn B --token-address "$CASH"

# 2. Balances with numbers that are easy to look for.
Z=000000000000000000
task bond-6-mint dvp:erc1155:mint --pn A --name TBOND --to $ME --id 1 --value 4847
task cash-6-mint tokens:enygma:mint --pn B --symbol TCASH --to $ME --amount 512377
sleep 60
task bond-7-deposit dvp:erc1155:deposit --pn A --name TBOND --id 1 --amount 73
task cash-7-deposit dvp:enygma:deposit --pn B --symbol TCASH --amount 7331
sleep 120

# 3. The trade: Bank A's side first, then Bank B's side with the same shared id.
S=0x$(openssl rand -hex 32)
task trade-1-bank-a dvp:erc1155:enygma:swap --pn A --token-id 1 --token-value 10 --token-data 0x --token-name TBOND --enygma-amount "1000$Z" --enygma-resource-id "$RC" --dest-chain-id 12346 --shared-id "$S"
sleep 60
task trade-2-bank-b dvp:enygma:erc1155:swap --pn B --symbol TCASH --amount "1000$Z" --nft-id 1 --nft-amount-or-one 10 --nft-resource-id "$RB" --chain-id 12345 --shared-id "$S"
sleep 120
task trade-3-withdraw-b dvp:erc1155:withdraw --pn B --name TBOND --id 1 --value 10
task trade-4-withdraw-a dvp:enygma:withdraw --pn A --symbol TCASH --amount 1000
sleep 90
task balance-b-bonds dvp:erc1155:get-balance --pn B --name TBOND --address $ME --id 1
task balance-a-cash tokens:enygma:get-balance --pn A --symbol TCASH --address $ME
task balance-a-bonds dvp:erc1155:get-balance --pn A --name TBOND --address $ME --id 1
task balance-b-cash tokens:enygma:get-balance --pn B --symbol TCASH --address $ME

# 4. Read the hub the way any of the four banks could.
docker compose cp "$HERE/hub.cjs" contracts:/tmp/hub.cjs > /dev/null 2>&1
inside contracts sh -c 'cp /tmp/hub.cjs ./hub.cjs'
NUM="{\"bonds Bank A was given\":\"4847\",\"bonds Bank A deposited\":\"73\",\"bonds left on deposit\":\"63\",\"bonds traded\":\"10\",\"cash Bank B was given\":\"512377$Z\",\"cash Bank B deposited\":\"7331$Z\",\"cash left on deposit\":\"6331$Z\",\"cash traded\":\"1000$Z\"}"
inside -e MODE=look -e NUMBERS="$NUM" contracts npx hardhat run --no-compile hub.cjs > "$HOME/look.json" 2>&1
seal "$HOME/look.json" look
for s in a b; do docker compose logs --no-color --no-log-prefix --tail 600 relayer-$s 2>&1 | clean | grep -iE 'error|dvp|swap|deposit' | tail -n 60; echo ======; done > "$HOME/relayers.txt"
seal "$HOME/relayers.txt" relayers
