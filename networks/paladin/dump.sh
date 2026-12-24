# Saves the whole database of each Paladin node, once all rounds are done.
#   bash networks/paladin/dump.sh <folder>
i=0
for who in issuer bankA bankB; do
  i=$((i+1))
  kubectl exec -n paladin paladin-node$i-0 -c postgres -- sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" pg_dumpall -U "${POSTGRES_USER:-postgres}" -h 127.0.0.1 --data-only' 2> /dev/null | gzip -9 > "$1/node-$who.sql.gz"
  echo "$who: $(gunzip -c "$1/node-$who.sql.gz" | wc -c) bytes"
done
