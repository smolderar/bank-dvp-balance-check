// Reads the local Private Network Hub the way any of the four banks could, and looks for the numbers of the trade.
const { ethers, artifacts } = require("hardhat");

async function main() {
  const env = process.env;
  const hub = new ethers.JsonRpcProvider(env.PNH_RPC_URL);
  const events = {}, calls = {};
  console.log = () => {};
  for (const name of await artifacts.getAllFullyQualifiedNames()) {
    const { abi } = await artifacts.readArtifact(name);
    let i;
    try { i = new ethers.Interface(abi); } catch { continue; }
    i.forEachEvent((e) => (events[e.topicHash] ??= e.name));
    i.forEachFunction((f) => (calls[f.selector] ??= f.name));
  }
  const looked = JSON.parse(env.NUMBERS);
  // The bare number in hex, without padding, so packed data is searched too.
  const needles = Object.entries(looked).map(([k, v]) => [k, BigInt(v).toString(16)]);
  const last = await hub.getBlockNumber();
  const found = Object.fromEntries(needles.map(([k]) => [k, {}]));
  const summary = {};
  let transactions = 0, bytes = 0, logs = 0;
  for (let n = 0; n <= last; n++) {
    const b = await hub.getBlock(n, true);
    for (const t of b.prefetchedTransactions) {
      const r = await hub.getTransactionReceipt(t.hash);
      const call = calls[t.data.slice(0, 10)] ?? (t.to ? t.data.slice(0, 10) : "contract creation");
      transactions++;
      bytes += (t.data.length - 2) / 2;
      summary[call] = (summary[call] ?? 0) + 1;
      const mark = (k, where) => (found[k][where] = (found[k][where] ?? 0) + 1);
      for (const [k, x] of needles) {
        if (t.data.toLowerCase().includes(x)) mark(k, `call ${call}`);
        for (const l of r.logs) if ((l.data + l.topics.join("")).toLowerCase().includes(x)) mark(k, `event ${events[l.topics[0]] ?? l.topics[0]}`);
      }
      for (const l of r.logs) { logs++; bytes += (l.data.length - 2) / 2 + 32 * l.topics.length; }
    }
  }
  process.stdout.write(JSON.stringify({ blocks: last + 1, transactions, events: logs, bytesSearched: bytes, looked, found, calls: summary }, null, 1) + "\n");
}
main().catch((e) => { console.error(e); process.exit(1); });
