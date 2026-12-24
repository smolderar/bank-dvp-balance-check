# Runs the situations on a fresh machine and commits what came out, also when something stops.
#   bash stress-networks/job.sh trial|scored        a trial isn't locked on the testnet, goes to its own folder and can play some situations only
set +e
MODE=$1; ONLY=$(sed -n 2p run/stress-networks.txt); [ "$MODE" = trial ] && export DATA=data/stress-trial && N=1 || N=3
rm -rf "$DATA"; mkdir -p "$DATA"; LOG=$DATA/log.txt
git config user.name "github-actions[bot]"; git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
save() { git add "$DATA" && git commit -q -m "$1"; for i in 1 2 3 4 5; do git pull -q --rebase origin "$BRANCH" && git push -q origin "HEAD:$BRANCH" && return; sleep 5; done; }
if [ "$MODE" = scored ]; then node stress-networks/anchor.mjs | tee -a "$LOG"; [ -s "$DATA/anchor.json" ] || exit 1; save "Stress tests on other networks: plan and scripts locked"; fi
unset TESTNET_SENDER_KEY
for k in 1 2 3 4; do bash networks/paladin/start.sh > /tmp/paladin.log 2>&1 && break; tail -5 /tmp/paladin.log >> "$LOG"; kind delete cluster --name paladin; sleep 30; done # a download can fail
node stress-networks/paladin.mjs "$ONLY" $N 2>&1 | tee -a "$LOG" &
P=$!; while kill -0 $P 2>/dev/null; do sleep 5; [ $((SECONDS % 180)) -lt 5 ] && save "Stress tests: log so far"; done
bash networks/paladin/dump.sh "$DATA/paladin"
save "Stress tests on other networks: Paladin"
kind delete cluster --name paladin
node stress-networks/every-amount.mjs "$DATA" 2>&1 | tee -a "$LOG"
if [ "$MODE" = scored ]; then
  mkdir -p /tmp/canton && curl -sSfL --retry 8 --retry-all-errors -o /tmp/canton.tgz https://github.com/digital-asset/canton/releases/download/v3.8.1/canton-open-source-3.8.1.tar.gz
  echo "11a50e38e322a9a8302ff489716e0a96dc9308a07e9584e69217cd92a8e1ca89  /tmp/canton.tgz" | sha256sum -c && tar xzf /tmp/canton.tgz -C /tmp/canton --strip-components=1
  git clone -q --depth 1 --branch 0.11.0 --filter=blob:none --sparse https://github.com/canton-network/splice /tmp/splice && git -C /tmp/splice sparse-checkout set daml/dars
  CANTON=/tmp/canton DARS_DIR=/tmp/splice/daml/dars HEAP=6g bash networks/canton/start.sh
  node stress-networks/canton.mjs v1 "" $N 2>&1 | tee -a "$LOG"; node stress-networks/canton.mjs v2 "" $N 2>&1 | tee -a "$LOG"
fi
node stress-networks/results.mjs "$DATA" | tee "$DATA/table.txt"
save "Stress tests on other networks: results"
