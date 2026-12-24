// Paladin keeps a hash of every bond and cash entry on its public chain. Can the other bank try every amount against those hashes?
//   node stress-networks/every-amount.mjs [folder]
// Bank B looks for the bonds Bank A kept, Bank A for the cash Bank B kept: all 600,001 amounts from 0.00 to 6,000.00, with every secret
// number (salt) its own node was given in the trade and with none. Each is given the other bank's address or public key as well.
import fs from "node:fs";
import { gunzipSync } from "node:zlib";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { createRequire } from "node:module";
import { keccak256, toUtf8Bytes, concat, toBeHex } from "ethers";
const { poseidon4 } = createRequire(import.meta.url)("poseidon-lite");

const STEP = 10000, TOP = 600000; // cents, as amounts with six decimals
const P = 21888242871839275222246405745257275088548364400416034343698204186575808495617n;
const mod = (x) => ((x % P) + P) % P, pow = (a, e) => { let r = 1n; for (a = mod(a); e; e >>= 1n) { if (e & 1n) r = (r * a) % P; a = (a * a) % P; } return r; };
const text = (s) => keccak256(toUtf8Bytes(s)), TYPE = text("NotoCoin(bytes32 salt,string owner,uint256 amount)");
const word = (n) => toBeHex(n, 32);
const noto = (owner) => { const o = text(owner); return (salt, amount) => keccak256(concat([TYPE, salt, o, word(amount)])); };
function point(packed) { // the owner's public key, unpacked
  const a = Buffer.from(packed.slice(2), "hex"), odd = Boolean(a[31] & 0x80); a[31] &= 0x7f;
  const y = BigInt(`0x${Buffer.from(a).reverse().toString("hex")}`), n = mod((1n - y * y) * pow(168700n - 168696n * ((y * y) % P), P - 2n));
  let s = 0n, q = P - 1n, z = 2n; while (!(q & 1n)) { q >>= 1n; s++; } while (pow(z, (P - 1n) / 2n) !== P - 1n) z++;
  let m = s, c = pow(z, q), t = pow(n, q), x = pow(n, (q + 1n) / 2n);
  while (t !== 1n) { let i = 0n, u = t; while (u !== 1n) { u = (u * u) % P; i++; } const g = pow(c, 1n << (m - i - 1n)); m = i; c = (g * g) % P; t = (t * c) % P; x = (x * g) % P; }
  return [x > (P - 1n) / 2n === odd ? x : P - x, y];
}
const zeto = (owner) => { const [x, y] = point(owner); return (salt, amount) => word(poseidon4([BigInt(amount), BigInt(salt), x, y])); };

if (!isMainThread) {
  const { kind, owner, salt, from, to, hashes } = workerData, h = (kind === "bonds" ? noto : zeto)(owner), on = new Set(hashes), hits = [];
  for (let i = from; i <= to; i++) if (on.has(h(salt, i * STEP))) hits.push(i * STEP);
  parentPort.postMessage(hits);
} else {
  const DIR = `${process.argv[2] ?? "data/stress-networks"}/paladin`, CPUS = 4;
  const search = async (job) => (await Promise.all(Array.from({ length: CPUS }, (_, k) => new Promise((done, bad) => {
    const size = Math.ceil((TOP + 1) / CPUS), w = new Worker(new URL(import.meta.url), { workerData: { ...job, from: k * size, to: Math.min(TOP, (k + 1) * size - 1) } });
    w.once("message", done); w.once("error", bad);
  })))).flat();
  const out = [];
  for (const f of fs.readdirSync(DIR).filter((x) => /^every-amount-\d\.json\.gz$/.test(x)).sort()) {
    const r = JSON.parse(gunzipSync(fs.readFileSync(`${DIR}/${f}`)));
    // Every 32-byte word anybody can read in the public transactions of the trade.
    const hashes = new Set();
    for (const t of r.chain) for (const d of [`0x${t.input.slice(10)}`, ...t.logs.flatMap((l) => [...l.topics, l.data])]) for (const [hex, step] of [[d.slice(2), 64]]) for (let i = 0; i + 64 <= hex.length; i += step) hashes.add(`0x${hex.slice(i, i + 64)}`);
    const coin = (node, kind, amount, locked = false) => r.readers[node].find((s) => s.schema.startsWith(kind === "bonds" ? "type=NotoCoin(" : "type=ZetoCoin(") && Number(s.data.amount) === amount && Boolean(s.data.locked) === locked);
    const salts = (node, kind) => [...new Set(r.readers[node].filter((s) => s.token === (kind === "bonds" ? "noto" : "zeto") && s.data.salt).map((s) => word(BigInt(s.data.salt))))];
    for (const [what, kind, reader, holder, kept, moved] of [["the bonds Bank A kept", "bonds", "bankB", "bankA", r.after.a, r.moves[0]], ["the cash Bank B kept", "cash", "bankA", "bankB", r.after.b, r.moves[1]]]) {
      const secret = coin(holder, kind, kept), known = coin(reader, kind, moved), tried = [...salts(reader, kind), word(0)], job = { kind, hashes: [...hashes] };
      let hits = [];
      for (const salt of tried) hits.push(...(await search({ ...job, owner: secret.data.owner, salt })));
      const row = { file: f, what, reader, onThePublicChain: hashes.has(word(BigInt(secret.id))), secretNumbersTried: tried.length, tries: tried.length * (TOP + 1), matches: hits.length,
        "control: the same search with the holder's own secret number finds": await search({ ...job, owner: secret.data.owner, salt: word(BigInt(secret.data.salt)) }), "what the holder kept": kept,
        "control: the reader finds what it was paid": await search({ ...job, owner: known.data.owner, salt: word(BigInt(known.data.salt)) }), "what the reader was paid": moved };
      out.push(row);
      console.log(`${f} | ${reader} looks for ${what} | ${row.tries} tries, ${row.matches} matches | controls found ${JSON.stringify(Object.entries(row).filter(([k]) => k.startsWith("control")).map(([, v]) => v))}, real ${kept} and ${moved}`);
    }
  }
  fs.writeFileSync(`${DIR}/every-amount.json`, JSON.stringify(out, null, 1) + "\n");
}
