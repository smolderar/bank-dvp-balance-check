// Reads the local Private Network Hub the way any of the four banks could, and looks for the numbers of the trade.
// MODE=decimals prints the cash token's decimals. MODE=look scans every block.
const hre = require("hardhat");
const { ethers, artifacts } = hre;

async function main() {
  const env = process.env;
  if (env.MODE === "decimals") {
    const p = new ethers.JsonRpcProvider(env.PRIVACY_NODE_B_RPC_URL);
    const t = new ethers.Contract(env.TOKEN_TCASH_ADDRESS, ["function decimals() view returns (uint8)"], p);
    console.log(`DECIMALS=${await t.decimals()}`);
    return;
  }
  const hub = new ethers.JsonRpcProvider(env.PNH_RPC_URL);
  const byTopic = {}, bySelector = {};
  for (const name of await artifacts.getAllFullyQualifiedNames()) {
    const { abi, contractName } = await artifacts.readArtifact(name);
    let i;
    try { i = new ethers.Interface(abi); } catch { continue; }
    i.forEachEvent((e) => (byTopic[e.topicHash] ??= { contractName, i, name: e.name }));
    i.forEachFunction((f) => (bySelector[f.selector] ??= { contractName, i, name: f.name }));
  }
  const looked = JSON.parse(env.NUMBERS);
  const words = Object.fromEntries(Object.entries(looked).map(([k, v]) => [k, BigInt(v).toString(16).padStart(64, "0")]));
  const last = await hub.getBlockNumber();
  const txs = [], hits = {};
  for (let n = Number(env.FROM_BLOCK || 0); n <= last; n++) {
    const b = await hub.getBlock(n, true);
    for (const t of b.prefetchedTransactions) {
      const r = await hub.getTransactionReceipt(t.hash);
      const f = bySelector[t.data.slice(0, 10)];
      const events = r.logs.map((l) => byTopic[l.topics[0]]?.name ?? l.topics[0].slice(0, 10));
      txs.push({ block: n, tx: t.hash, from: t.from, to: t.to, call: f?.name ?? t.data.slice(0, 10), status: r.status, bytes: (t.data.length - 2) / 2, events });
      for (const [k, w] of Object.entries(words)) {
        if (t.data.slice(10).toLowerCase().includes(w)) (hits[k] ??= []).push(`call data of ${f?.name ?? "?"} in block ${n}`);
        for (const l of r.logs) if ((l.data + l.topics.slice(1).join("")).toLowerCase().includes(w)) (hits[k] ??= []).push(`event ${byTopic[l.topics[0]]?.name ?? "?"} in block ${n}`);
      }
    }
  }
  console.log(JSON.stringify({ lastBlock: last, looked, hits, txs }, null, 1));
}
main().catch((e) => { console.error(e); process.exit(1); });
