#!/usr/bin/env bash
# Bank A (node A) sells 10 test bonds (ERC-1155) to Bank B (node B) for 1,000 test cash (an Enygma token), with the official Hardhat tasks.
set -uo pipefail
HERE="$GITHUB_WORKSPACE/local"; OUT="$HERE/log"; cd "$HOME/stack"
ME=0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 # the well-known local development account the stack uses
n=8
clean() { sed 's/\x1b\[[0-9;?]*[A-Za-z]//g' | tr '\r' '\n' | grep -v '^[[:space:]]*$' | grep -viE 'private.?key|secret|^    at |skipped \(cached\)|Compilation Timing|Forge build|forge build|────|  Total:' | cut -c1-260; }
inside() { docker compose exec -T "$@"; }
task() {
  n=$((n+1)); local f="$OUT/$(printf %02d $n)-$(echo "$1" | tr ':' '-').txt"
  echo "[$(date -u +%H:%M:%S)] npx hardhat $*" >> "$OUT/steps.txt"
  timeout 300 docker compose exec -T contracts npx hardhat "$@" 2>&1 | clean | tail -n 25 | tee "$f"
}
seal() { # keeps raw notes readable only for the author until they are checked
  local k; k=$(openssl rand -hex 32)
  openssl enc -aes-256-cbc -pbkdf2 -pass "pass:$k" -in "$1" -out "$OUT/$2.enc"
  echo -n "$k" | openssl pkeyutl -encrypt -pubin -inkey "$HERE/notes.pub" -pkeyopt rsa_padding_mode:oaep -out "$OUT/$2.k"
}
addr() { grep -oE '0x[0-9a-fA-F]{40}' | head -1; }
CASH=$(task tokens:enygma:deploy --pn B --name TestCash --symbol TCASH | grep -i 'deployed at' | addr); n=9
BOND=$(task dvp:erc1155:deploy --pn A --uri test://bond --name TBOND | grep -i 'deployed at' | addr); n=10
task tokens:register --pn B --token-address "$CASH"
task tokens:register --pn A --token-address "$BOND"
task tokens:approve-all-pn --pn A
task tokens:approve-all-pn --pn B
task submitTokenToHub --pn B --token-address "$CASH"
task submitTokenToHub --pn A --token-address "$BOND"
sleep 45
task getAllTokens
RC=$(task tokens:check-resource-id --symbol TCASH | grep -oE '0x[0-9a-fA-F]{64}' | head -1); n=18
RB=$(task tokens:check-resource-id --symbol TBOND | grep -oE '0x[0-9a-fA-F]{64}' | head -1); n=19
echo "resource ids: cash ${RC:-none} bond ${RB:-none}" | tee -a "$OUT/steps.txt"
inside contracts sh -c "echo TOKEN_TCASH_RESOURCE_ID=$RC >> .env; echo TOKEN_TBOND_RESOURCE_ID=$RB >> .env"
task tokens:approve-hub --symbol TCASH
task tokens:approve-hub --symbol TBOND
sleep 45
task getAllTokens
docker compose cp "$HERE/hub.cjs" contracts:/tmp/hub.cjs > /dev/null 2>&1
W=$(inside contracts pwd | tr -d '\r')
inside contracts cp /tmp/hub.cjs "$W/hub.cjs"
D=$(inside -e MODE=decimals contracts npx hardhat run --no-compile hub.cjs 2>&1 | clean | tee "$OUT/decimals.txt" | grep -oE 'DECIMALS=[0-9]+' | cut -d= -f2)
Z=$(printf '0%.0s' $(seq 1 "${D:-18}"))
task dvp:erc1155:mint --pn A --name TBOND --to $ME --id 1 --value 4847
task tokens:enygma:mint --pn B --symbol TCASH --to $ME --amount 512377
sleep 60
task dvp:erc1155:deposit --pn A --name TBOND --id 1 --amount 73
task dvp:enygma:deposit --pn B --symbol TCASH --amount 7331
sleep 90
S=0x$(openssl rand -hex 32)
task dvp:erc1155:enygma:swap --pn A --token-id 1 --token-value 10 --token-data 0x --token-name TBOND --enygma-amount "1000$Z" --enygma-resource-id "$RC" --dest-chain-id 12346 --shared-id "$S"
sleep 60
task dvp:enygma:erc1155:swap --pn B --symbol TCASH --amount "1000$Z" --nft-id 1 --nft-amount-or-one 10 --nft-resource-id "$RB" --chain-id 12345 --shared-id "$S"
sleep 120
task dvp:erc1155:withdraw --pn B --name TBOND --id 1 --value 10
task dvp:enygma:withdraw --pn A --symbol TCASH --amount 1000
sleep 90
task dvp:erc1155:get-balance --pn B --name TBOND --address $ME --id 1
task tokens:enygma:get-balance --pn A --symbol TCASH --address $ME
task dvp:erc1155:get-balance --pn A --name TBOND --address $ME --id 1
task tokens:enygma:get-balance --pn B --symbol TCASH --address $ME
NUM="{\"bonds Bank A was given\":\"4847\",\"bonds Bank A deposited\":\"73\",\"bonds left on deposit\":\"63\",\"bonds traded\":\"10\",\"cash Bank B was given\":\"512377$Z\",\"cash Bank B deposited\":\"7331$Z\",\"cash left on deposit\":\"6331$Z\",\"cash traded\":\"1000$Z\"}"
inside -e MODE=look -e NUMBERS="$NUM" contracts npx hardhat run --no-compile hub.cjs > "$HOME/look.json" 2>&1
seal "$HOME/look.json" look
for s in a b; do docker compose logs --no-color --no-log-prefix --tail 400 relayer-$s 2>&1 | clean | grep -iE 'error|dvp|swap|deposit' | tail -n 60; echo ======; done > "$HOME/relayers.txt"
seal "$HOME/relayers.txt" relayers
