# Shared helpers for the local Private Network test.
HERE="$GITHUB_WORKSPACE/local"; OUT="$HERE/run-$RUN"; cd "$HOME/stack"
ME=0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 # the well-known local development account the stack uses
sleep() { command sleep $(( $1 >= 60 ? $1 * ${SLOWER:-1} : $1 )); } # SLOWER=2 doubles the long waits
clean() { sed 's/\x1b\[[0-9;?]*[A-Za-z]//g' | tr '\r' '\n' | sed -E 's/^([-\\|\/]{2,})//' | grep -v '^[[:space:]]*$' | grep -viE 'private.?key|secret|^    at |skipped \(cached\)|Compilation Timing|Forge build|forge build|────|  Total:' | cut -c1-260; }
inside() { docker compose exec -T "$@"; }
step() { echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) $*" >> "$OUT/steps.txt"; }
task() { # task <name> <hardhat task and options>
  local name="$1"; shift; step "npx hardhat $*"
  timeout 120 docker compose exec -T contracts npx hardhat "$@" 2>&1 | clean | tail -n 25 > "$HOME/last.txt"
  { echo "## $name"; cat "$HOME/last.txt"; echo; } >> "$OUT/output.txt"; cat "$HOME/last.txt"
}
seal() { # keeps raw notes readable only for the author until they are checked
  local k; k=$(openssl rand -hex 32)
  openssl enc -aes-256-cbc -pbkdf2 -pass "pass:$k" -in "$1" -out "$OUT/$2.enc"
  echo -n "$k" | openssl pkeyutl -encrypt -pubin -inkey "$HERE/notes.pub" -pkeyopt rsa_padding_mode:oaep -out "$OUT/$2.k"
}
addr() { grep -oE '0x[0-9a-fA-F]{40}' | head -1; }
resource() { # waits until the hub lists the token, then prints its resource id
  local r i; for i in $(seq 1 20); do
    r=$(task "hub id of $1" tokens:check-resource-id --symbol "$1" | grep -oE '0x[0-9a-fA-F]{64}' | head -1); [ -n "$r" ] && { echo "$r"; return; }
    [ "$i" = 8 ] && { step "restarting the relayers"; docker compose restart relayer-a relayer-b relayer-c relayer-d > /dev/null 2>&1; sleep 30; }
    sleep 15
  done
}
