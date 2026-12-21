#!/usr/bin/env bash
# Bank A sells test bonds (ERC-1155) to Bank B for test cash (an Enygma token), with the official Hardhat tasks.
set -uo pipefail
OUT="$GITHUB_WORKSPACE/local/log"; cd "$HOME/stack"
n=0
task() {
  n=$((n+1)); local f="$OUT/$(printf %02d $n)-$(echo "$1" | tr ':' '-').txt"
  echo "[$(date -u +%H:%M:%S)] npx hardhat $*" | tee -a "$OUT/steps.txt"
  timeout 300 docker compose exec -T contracts npx hardhat "$@" 2>&1 | sed 's/\x1b\[[0-9;?]*[A-Za-z]//g' | tr '\r' '\n' | grep -v '^[[:space:]]*$' | grep -viE 'private.?key|secret' | tail -n 40 | cut -c1-300 > "$f"
}
task help
task participants:get-all
task tokens:enygma:deploy --pn B --name TestCash --symbol TCASH
task dvp:erc1155:deploy --pn A --uri test://bond --name TBOND
sleep 20
task tokens:approve-all-pn --pn A
task tokens:approve-all-pn --pn B
sleep 30
task tokens:approve-all-hub
sleep 30
task getAllTokens
