# Starts a local Canton network with five nodes and the official test packages of the token standard.
#   CANTON=folder of the Canton release  DARS_DIR=folder with the packages  bash networks/canton/start.sh
cd "$(dirname "$0")"
OUT=${OUT:-/tmp/canton-net}; mkdir -p "$OUT"; rm -f "$OUT"/boot.log
export DARS=$DARS_DIR/splice-test-token-v1-1.0.3.dar,$DARS_DIR/splice-token-test-trading-app-1.0.4.dar,$DARS_DIR/splice-test-token-v2-1.0.3.dar,$DARS_DIR/splice-token-test-trading-app-v2-1.0.4.dar
nohup env JAVA_OPTS="-Xmx${HEAP:-4g}" "$CANTON"/bin/canton daemon -c net.conf --bootstrap boot.canton --log-file-name "$OUT/canton.log" --log-level-stdout=WARN > "$OUT/boot.log" 2>&1 &
for i in $(seq 1 120); do grep -q "NETWORK READY" "$OUT/boot.log" && break; sleep 3; done
grep "NETWORK READY" "$OUT/boot.log" || { tail -40 "$OUT/boot.log"; exit 1; }
