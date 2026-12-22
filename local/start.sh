#!/usr/bin/env bash
# Starts a local Rayls Private Network with four banks, using the official rayls CLI. Nothing here touches a public chain.
set -uo pipefail
mkdir -p "$HOME/stack"
source "$GITHUB_WORKSPACE/local/lib.sh"
mkdir -p "$OUT"
step "rayls init --full --members 4 --public-chain local"
rayls init --full --members 4 --public-chain local --no-blockscout < /dev/null > "$HOME/init.log" 2>&1; code=$?
step "init exit $code"
for t in 1 2 3; do
  [ $code -eq 0 ] && break
  sleep 90; step "docker compose up -d, try $t"
  docker compose up -d > /dev/null 2>&1; code=$?; step "exit $code"
done
[ $code -eq 0 ] && sleep 120
{ echo "rayls-sovereign-cli ${CLI_COMMIT:-unknown}"; docker images --digests --format '{{.Repository}}:{{.Tag}} {{.Digest}}' | sort; } > "$OUT/versions.txt"
exit $code
