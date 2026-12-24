// Goes through everything a node holds at the end, not only what it got in one trade: is any of the other bank's balances in it?
//   node networks/nodes.mjs <folder with the rounds> <out.json>     (needs COIN_SECRET, so it runs after the guesses are saved)
// Canton: every transaction the node was given since the first round. Paladin: a dump of the node's whole database.
// Every number is compared, written as text, as 0x..., as a 32-byte word, and inside encoded blobs.
import fs from "node:fs";
import { gunzipSync } from "node:zlib";
import { BONDS, CASH, PRACTICE, SCORED, dec, target } from "./coins.mjs";

const ROOT = process.argv[2] ?? "data/networks";
const ALL = [...PRACTICE, ...SCORED];
const out = {};
for (const net of fs.readdirSync(ROOT).filter((d) => fs.existsSync(`${ROOT}/${d}/R40.json.gz`)).sort()) {
  out[net] = {};
  for (const f of fs.readdirSync(`${ROOT}/${net}`).filter((x) => x.startsWith("node-")).sort()) {
    const raw = gunzipSync(fs.readFileSync(`${ROOT}/${net}/${f}`)).toString("latin1");
    const parts = [raw];
    for (const m of raw.matchAll(/[A-Za-z0-9+/]{80,}={0,2}/g)) parts.push(Buffer.from(m[0], "base64").toString("latin1")); // encoded contracts
    for (const m of raw.matchAll(/(?:\\\\x|0x)([0-9a-f]{40,})/gi)) parts.push(Buffer.from(m[1], "hex").toString("latin1")); // encoded columns and calls
    const text = parts.join("\n");
    const numbers = new Set();
    for (const m of text.matchAll(/\d+\.\d+|\d+/g)) { const v = Number(m[0]); numbers.add(m[0].includes(".") ? Math.round(v * 1e6) : v); }
    for (const m of text.matchAll(/0x([0-9a-f]{1,16})(?![0-9a-f])/gi)) numbers.add(Number(m[0]));
    const words = new Set(); for (const m of text.matchAll(/0{20,}([1-9a-f][0-9a-f]{0,15})/gi)) for (let k = 1; k <= m[1].length; k++) words.add(parseInt(m[1].slice(0, k), 16));
    const has = (n) => numbers.has(n) || words.has(n);
    const count = (g) => ALL.filter((i) => has(g(i))).length;
    out[net][f.replace(/^node-|\..*$/g, "")] = {
      bytes: raw.length, "different numbers": numbers.size,
      "Bank A's bonds before": count((i) => target(net, i, "A")), "Bank A's bonds left": count((i) => target(net, i, "A") - BONDS),
      "Bank B's cash before": count((i) => target(net, i, "B")), "Bank B's cash left": count((i) => target(net, i, "B") - CASH),
      "decoys (balances from another seed)": count((i) => target(`${net}/decoy`, i, "A") - BONDS) + count((i) => target(`${net}/decoy`, i, "B") - CASH),
    };
  }
}
if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify(out, null, 1) + "\n");
for (const [net, o] of Object.entries(out)) for (const [n, v] of Object.entries(o)) console.log(net.padEnd(10), n.padEnd(9), JSON.stringify(v));
