cd "$(dirname "$0")/../.." && (cd networks/paladin && npm install --no-audit --no-fund > /dev/null 2>&1); VERBOSE=1 DATA=/tmp/lab timeout 1500 node networks/paladin/run.mjs 1,2
