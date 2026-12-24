cd "$(dirname "$0")/../.."
VERBOSE= DATA=/tmp/lab timeout 1500 node networks/paladin/run.mjs 1,2,3,4
mkdir -p lab/data && cp -r /tmp/lab/paladin lab/data/
kubectl get pods -n paladin -o jsonpath='{range .items[*]}{.metadata.name}{": "}{range .spec.containers[*]}{.name}{" "}{end}{"\n"}{end}'
for n in 1 2 3; do
  p=$(kubectl get pods -n paladin -o name | grep "node$n" | grep paladin- | head -1)
  kubectl exec -n paladin "$p" -c postgres -- sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" psql -U "${POSTGRES_USER:-postgres}" -h 127.0.0.1 -l -t | cut -c1-60; PGPASSWORD="$POSTGRES_PASSWORD" pg_dumpall -U "${POSTGRES_USER:-postgres}" -h 127.0.0.1 --data-only' > /tmp/node$n.sql 2> /tmp/node$n.err
  echo "node$n $p: $(wc -c < /tmp/node$n.sql) bytes"; head -c 300 /tmp/node$n.err; grep -c . /tmp/node$n.sql; grep '^COPY' /tmp/node$n.sql | cut -c1-120
done
gzip -9 -c /tmp/node3.sql > lab/data/node3.sql.gz; ls -la lab/data
