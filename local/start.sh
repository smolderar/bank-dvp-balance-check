#!/usr/bin/env bash
# Starts a local Rayls Private Network with four banks, using the official rayls CLI. Nothing here touches a public chain.
set -uo pipefail
OUT="$GITHUB_WORKSPACE/local/log"; mkdir -p "$OUT"
say() { echo "[$(date -u +%H:%M:%S)] $*" | tee -a "$OUT/steps.txt"; }
mkdir -p "$HOME/stack" && cd "$HOME/stack"
say "rayls init --full --members 4"
rayls init --full --members 4 --no-blockscout < /dev/null > "$HOME/init.log" 2>&1; say "init exit $?"
tail -n 25 "$HOME/init.log" | sed 's/\x1b\[[0-9;]*[A-Za-z]//g' > "$OUT/init-tail.txt"
for i in $(seq 1 60); do
  h=$(docker inspect --format '{{.State.Health.Status}}' "$(docker compose ps -q contracts)" 2>/dev/null)
  [ "$h" = healthy ] && break; sleep 10
done
say "contracts container: ${h:-none} after $((i*10)) s"
docker compose ps -a --format '{{.Service}} {{.Status}}' > "$OUT/services.txt"
free -m > "$OUT/memory.txt"
docker compose exec -T contracts sh -c "grep -oE '^[A-Z0-9_]+=(0x[0-9a-fA-F]{40}|http[^ ]*|[0-9]+)?$' .env | cut -c1-140" > "$OUT/addresses.txt" 2>&1
