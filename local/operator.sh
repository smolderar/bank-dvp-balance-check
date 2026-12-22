#!/usr/bin/env bash
# The same trade as run 1, then the supervisor's side: what does the operator's own audit service (rayls-sovereign-pnh-governance) read?
set -uo pipefail
export RUN=1
source "$GITHUB_WORKSPACE/local/lib.sh"
# On this local stack the audit service and its database start with different passwords, so the service can't log in.
# Give the throwaway database the password the service was configured with.
P=/parfin/rayls-privacy-pnh-governance-api/.env
if [ "$1" = before ]; then
  for i in $(seq 1 10); do docker compose cp "governance-api:$P" "$HOME/gov.env" > /dev/null 2>&1 && break; sleep 10; done
  sed -E 's/=.*//' "$HOME/gov.env" | tr '\n' ' ' | cut -c1-900 > "$OUT/audit-service-settings.txt"
  W=$(grep -iE '^(DATABASE|DB|POSTGRES)[A-Z_]*(PASSWORD|PASS|PWD)=' "$HOME/gov.env" | head -1 | cut -d= -f2- | tr -d '"\r')
  [ -z "$W" ] && W=$(grep -oE 'postgres(ql)?://[^ ]+' "$HOME/gov.env" | head -1 | sed -E 's#.*://[^:]+:([^@]+)@.*#\1#')
  [ -z "$W" ] && W=$(grep -oE 'password=[^ \"]+' "$HOME/gov.env" | head -1 | cut -d= -f2-)
  inside postgres sh -c "psql -U \"\$POSTGRES_USER\" -d \"\$POSTGRES_DB\" -qc \"alter user \$POSTGRES_USER with password '$W'\"" && step "audit service password aligned"
  docker compose restart governance-api governance-listener governance-flagger > /dev/null 2>&1; sleep 45
  docker compose ps -a --format '{{.Service}} {{.Status}}' | grep governance >> "$OUT/audit-service-settings.txt"
  exit 0
fi
sleep 120
S=$(grep -oE 'shared-id 0x[0-9a-f]{64}' "$OUT/steps.txt" | tail -1 | cut -d' ' -f2)
A=http://localhost:9100/audit
curl -s -m 20 "$A/transactions/dvp/swap/$S" > "$OUT/audit-swap.json"
curl -s -m 20 "$A/transactions" > "$OUT/audit-transactions.json"
curl -s -m 20 "$A/participants" > "$OUT/audit-participants.json"
docker compose ps -a --format '{{.Service}} {{.Status}}' | grep governance >> "$OUT/audit-service-settings.txt"
docker compose logs --no-color --no-log-prefix --tail 30 governance-listener 2>&1 | clean | tail -n 15 >> "$OUT/audit-service-settings.txt"
step "audit API read"
