#!/usr/bin/env bash
# Starts a local Rayls Private Network with four banks, using the official rayls CLI. Nothing here touches a public chain.
set -uo pipefail
OUT="$GITHUB_WORKSPACE/local/log"; rm -rf "$OUT"; mkdir -p "$OUT"
say() { echo "[$(date -u +%H:%M:%S)] $*" | tee -a "$OUT/steps.txt"; }
clean() { sed 's/\x1b\[[0-9;?]*[A-Za-z]//g' | tr '\r' '\n' | grep -v '^[[:space:]]*$' | grep -viE 'private.?key|secret' | cut -c1-260; }
mkdir -p "$HOME/stack" && cd "$HOME/stack"
say "rayls init --full --members ${MEMBERS:-4} --public-chain local"
rayls init --full --members "${MEMBERS:-4}" --public-chain local --no-blockscout < /dev/null > "$HOME/init.log" 2>&1; code=$?
say "init exit $code"
if [ $code -ne 0 ]; then
  docker compose logs --no-color --no-log-prefix contracts 2>&1 | clean | tail -n 90 > "$OUT/contracts-log.txt"
  for t in 1 2; do
    say "docker compose up -d, try $t"
    docker compose up -d > /dev/null 2>&1; code=$?; say "exit $code"
    [ $code -eq 0 ] && break
    docker compose logs --no-color --no-log-prefix --tail 60 contracts 2>&1 | clean > "$OUT/contracts-log-$t.txt"
  done
fi
docker compose ps -a --format '{{.Service}} {{.Status}}' > "$OUT/services.txt"
docker compose exec -T contracts sh -c "grep -oE '^[A-Z0-9_]+=(0x[0-9a-fA-F]{40}|http[^ ]*|[0-9]+)?$' .env | cut -c1-140" > "$OUT/addresses.txt" 2>&1
exit $code
