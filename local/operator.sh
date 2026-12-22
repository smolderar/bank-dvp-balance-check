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
  W=$(grep -oE 'postgres(ql)?://[^ ]+' "$HOME/gov.env" | head -1 | sed -E 's#.*://[^:]+:([^@]+)@.*#\1#')
  [ -z "$W" ] && W=$(grep -oE 'password=[^ \"]+' "$HOME/gov.env" | head -1 | cut -d= -f2-)
  inside postgres sh -c "psql -U \"\$POSTGRES_USER\" -d \"\$POSTGRES_DB\" -qc \"alter user \$POSTGRES_USER with password '$W'\"" && step "audit service password aligned"
  docker compose restart governance-api governance-listener governance-flagger > /dev/null 2>&1; sleep 45
  exit 0
fi
sleep 120
S=$(grep -oE 'shared-id 0x[0-9a-f]{64}' "$OUT/steps.txt" | tail -1 | cut -d' ' -f2)
A=http://localhost:9100/audit/transactions
curl -s -m 20 "$A" | jq . > "$OUT/audit-list.json"
{
  echo '['
  curl -s -m 20 "$A/dvp/swap/${S#0x}" | jq -c '{asked: "the swap", answer: .}'
  for i in $(jq -r '.data[] | select(.idType == "transaction_id") | .id' "$OUT/audit-list.json"); do echo ,; curl -s -m 20 "$A/dvp/$i" | jq -c --arg i "$i" '{asked: $i, answer: .}'; done
  echo ']'
} | jq . > "$OUT/audit-details.json"
step "audit API read"
