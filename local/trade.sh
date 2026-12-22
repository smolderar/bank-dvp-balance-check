#!/usr/bin/env bash
# Bank A (node A) sells test bonds (ERC-1155) to Bank B (node B) for test cash (an Enygma token), with the official Hardhat tasks.
set -uo pipefail
source "$GITHUB_WORKSPACE/local/lib.sh"
case $RUN in # what each bank issues; everything else is the same in every run (see PLAN-LOCAL.md)
  1) A_ISSUES=904847003019; B_ISSUES=512377 ;;
  2) A_ISSUES=88120554771; B_ISSUES=7903111 ;;
  3) A_ISSUES=7300451929313; B_ISSUES=19447 ;;
esac
A_DEPOSITS=71911027443; BONDS=10357019211; A_LEFT=61554008232
B_DEPOSITS=7331; CASH=1223; B_LEFT=6108; Z=000000000000000000

# 1. Both tokens: deploy on the bank's own chain, register, approve there, submit to the hub, approve on the hub.
C=$(task 'Bank B deploys cash' tokens:enygma:deploy --pn B --name TestCash --symbol TCASH | grep -i 'deployed at' | addr)
T=$(task 'Bank A deploys bond' dvp:erc1155:deploy --pn A --uri test://bond --name TBOND | grep -i 'deployed at' | addr)
task 'register cash' tokens:register --pn B --token-address "$C" > /dev/null
task 'register bond' tokens:register --pn A --token-address "$T" > /dev/null
task 'approve on A' tokens:approve-all-pn --pn A > /dev/null
task 'approve on B' tokens:approve-all-pn --pn B > /dev/null
task 'cash to hub' submitTokenToHub --pn B --token-address "$C" > /dev/null
task 'bond to hub' submitTokenToHub --pn A --token-address "$T" > /dev/null
RC=$(resource TCASH); RB=$(resource TBOND)
[ -n "$RC" ] && [ -n "$RB" ] || { step "stopped: a token never reached the hub"; exit 1; }
inside contracts sh -c "echo TOKEN_TCASH_RESOURCE_ID=$RC >> .env; echo TOKEN_TBOND_RESOURCE_ID=$RB >> .env"
task 'hub approves cash' tokens:approve-hub --symbol TCASH > /dev/null
task 'hub approves bond' tokens:approve-hub --symbol TBOND > /dev/null
for _ in $(seq 1 20); do
  n=$( { task 'status bond' tokens:statuses --pn A --token-address "$T"; task 'status cash' tokens:statuses --pn B --token-address "$C"; } | grep -c 'Hub:.*AUTHORIZED (2)')
  [ "$n" = 2 ] && break; sleep 20
done

# 2. Each bank issues its asset on its own chain and moves part of it into DvP.
task 'Bank A issues bonds' dvp:erc1155:mint --pn A --name TBOND --to $ME --id 1 --value $A_ISSUES > /dev/null
task 'Bank B issues cash' tokens:enygma:mint --pn B --symbol TCASH --to $ME --amount $B_ISSUES > /dev/null
sleep 90
task 'Bank A deposits' dvp:erc1155:deposit --pn A --name TBOND --id 1 --amount $A_DEPOSITS > /dev/null
task 'Bank B deposits' dvp:enygma:deposit --pn B --symbol TCASH --amount $B_DEPOSITS > /dev/null
sleep 120

# 3. The trade: Bank A's side first, then Bank B's side with the same shared id.
S=0x$(openssl rand -hex 32)
task 'Bank A offers' dvp:erc1155:enygma:swap --pn A --token-id 1 --token-value $BONDS --token-data 0x --token-name TBOND --enygma-amount "$CASH$Z" --enygma-resource-id "$RC" --dest-chain-id 12346 --shared-id "$S" > /dev/null
sleep 60
task 'Bank B accepts' dvp:enygma:erc1155:swap --pn B --symbol TCASH --amount "$CASH$Z" --nft-id 1 --nft-amount-or-one $BONDS --nft-resource-id "$RB" --chain-id 12345 --shared-id "$S" > /dev/null
sleep 150
task 'Bank A withdraws the cash' dvp:enygma:withdraw --pn A --symbol TCASH --amount $CASH > /dev/null
sleep 90
{
  echo "Bank B bonds: $(task 'balance' dvp:erc1155:get-balance --pn B --name TBOND --address $ME --id 1 | grep -oE '[0-9]+$' | tail -1)"
  echo "Bank A cash: $(task 'balance' tokens:enygma:get-balance --pn A --symbol TCASH --address $ME | grep -oE '[0-9.]+$' | tail -1)"
  echo "Bank A bonds: $(task 'balance' dvp:erc1155:get-balance --pn A --name TBOND --address $ME --id 1 | grep -oE '[0-9]+$' | tail -1)"
  echo "Bank B cash: $(task 'balance' tokens:enygma:get-balance --pn B --symbol TCASH --address $ME | grep -oE '[0-9.]+$' | tail -1)"
} > "$OUT/balances.txt"

# 4. Read the hub the way any of the four banks could.
step "reading the hub"
docker compose cp "$HERE/hub.cjs" contracts:/tmp/hub.cjs > /dev/null 2>&1
inside contracts sh -c 'cp /tmp/hub.cjs ./hub.cjs'
NUM=$(jq -nc --arg ai $A_ISSUES --arg ad $A_DEPOSITS --arg al $A_LEFT --arg t $BONDS --arg bi "$B_ISSUES$Z" --arg bd "$B_DEPOSITS$Z" --arg bl "$B_LEFT$Z" --arg p "$CASH$Z" \
  '{"bonds Bank A issued":$ai,"bonds Bank A put on deposit":$ad,"bonds left on deposit":$al,"bonds traded":$t,"cash Bank B issued":$bi,"cash Bank B put on deposit":$bd,"cash left on deposit":$bl,"cash paid":$p}')
inside -e NUMBERS="$NUM" contracts npx hardhat run --no-compile hub.cjs 2> /dev/null > "$HOME/hub.json"
if jq -e '.found | (."cash Bank B put on deposit", ."cash left on deposit", ."cash paid", ."bonds traded") | length == 0' "$HOME/hub.json" | grep -qv true || ! jq -e . "$HOME/hub.json" > /dev/null; then
  step "hub reading kept aside for review"; seal "$HOME/hub.json" hub
else
  cp "$HOME/hub.json" "$OUT/hub.json"; step "hub reading saved"
fi
if [ "$RUN" = 1 ]; then # what the operator's own services know, for a separate check
  { docker compose ps -a --format '{{.Service}} {{.Status}}'; for s in governance-api governance-listener governance-flagger; do echo "== $s"; docker compose logs --no-color --no-log-prefix --tail 25 $s 2>&1 | cut -c1-400; done
    inside postgres sh -c 'for d in $(psql -U "$POSTGRES_USER" -Atc "select datname from pg_database where not datistemplate"); do echo "## $d"; psql -U "$POSTGRES_USER" -d $d -Atc "select relname, n_live_tup from pg_stat_user_tables order by 1"; done'; } > "$HOME/operator.txt" 2>&1
  seal "$HOME/operator.txt" operator
fi
