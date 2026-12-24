cd "$(dirname "$0")/../.."
rm -rf /tmp/lab
time DATA=/tmp/lab timeout 1900 node networks/paladin/run.mjs
bash networks/paladin/dump.sh /tmp/lab/paladin
node networks/guess.mjs /tmp/lab /tmp/lab/guesses.json
node networks/search.mjs /tmp/lab /tmp/lab/search.json
node networks/nodes.mjs /tmp/lab /tmp/lab/nodes.json
du -sh /tmp/lab/paladin; ls -la /tmp/lab/paladin | tail -5
rm -rf lab/data; mkdir -p lab/data && cp /tmp/lab/*.json lab/data/ && cp /tmp/lab/paladin/R0* /tmp/lab/paladin/node-bankB.sql.gz lab/data/
