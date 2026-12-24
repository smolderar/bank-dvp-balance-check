// Reads the saved situations again, from the raw records only, and writes what came out.
//   node stress-networks/results.mjs [folder]          writes results.json
//   node stress-networks/results.mjs [folder] check    compares with results.json, changes nothing
//   node stress-networks/results.mjs [folder] tamper   changes four copies on purpose; the check has to catch all four
import fs from "node:fs";
import os from "node:os";
import { gunzipSync, gzipSync } from "node:zlib";
import { execFileSync } from "node:child_process";
import { judge, outline, wanted } from "./common.mjs";

const ROOT = process.argv[2] ?? "data/stress-networks", mode = process.argv[3] ?? "";
const load = (f) => JSON.parse(gunzipSync(fs.readFileSync(f)));
const OWN = { a: "bankA", b: "bankB" }, OTHER = { a: "bankB", b: "bankA" };

// Everything one node holds at the end, numbers inside encoded blobs included.
function numbersOf(f) {
  const raw = gunzipSync(fs.readFileSync(f)).toString("latin1"), found = new Set(), parts = [raw];
  for (const m of raw.matchAll(/[A-Za-z0-9+/]{80,}={0,2}/g)) parts.push(Buffer.from(m[0], "base64").toString("latin1"));
  for (const m of raw.matchAll(/(?:\\\\x|0x)([0-9a-f]{40,})/gi)) parts.push(Buffer.from(m[1], "hex").toString("latin1"));
  const text = parts.join("\n");
  for (const m of text.matchAll(/\d+\.\d+|\d+/g)) found.add(m[0].includes(".") ? Math.round(Number(m[0]) * 1e6) : Number(m[0]));
  for (const m of text.matchAll(/0x([0-9a-f]{1,16})(?![0-9a-f])/gi)) found.add(Number(m[0]));
  for (const m of text.matchAll(/0{20,}([1-9a-f][0-9a-f]{0,15})/gi)) for (let k = 1; k <= m[1].length; k++) found.add(parseInt(m[1].slice(0, k), 16));
  return found;
}
function everything() {
  const out = {};
  for (const net of fs.readdirSync(ROOT).filter((d) => fs.existsSync(`${ROOT}/${d}/rows.json`)).sort()) {
    const dir = `${ROOT}/${net}`, files = fs.readdirSync(dir).filter((f) => /-\d\.json\.gz$/.test(f) && !f.startsWith("node-")).sort();
    const rows = files.map((f) => load(`${dir}/${f}`));
    const whole = Object.fromEntries(fs.readdirSync(dir).filter((f) => f.startsWith("node-")).map((f) => [f.replace(/^node-|\..*$/g, ""), numbersOf(`${dir}/${f}`)]));
    const usual = rows.find((r) => r.situation === "normal");
    const n = (out[net] = { situations: {}, wholeNode: {} });
    for (const r of rows) {
      const j = judge(net, r, r.readers), s = (n.situations[r.situation] ??= { times: 0, balancesAsExpected: 0, otherBankSawABalance: 0, sameRecordsForBankBAsInANormalTrade: 0, tries: {} });
      s.times++; s.balancesAsExpected += j.asExpected; s.otherBankSawABalance += j.otherBankSaw;
      s.sameRecordsForBankBAsInANormalTrade += JSON.stringify(outline(net, r.readers.bankB)) === JSON.stringify(outline(net, usual.readers.bankB));
      for (const [k, v] of Object.entries(r.notes)) { const t = (s.tries[k] ??= typeof v === "object" ? { refused: 0, answers: [] } : []); if (typeof v === "object") { t.refused += v.refused; if (v.answer && !t.answers.includes(v.answer)) t.answers.push(v.answer); } else t.push(v); }
      if (r.chain) { const shape = `${r.chain.length} transactions, ${r.chain.reduce((t, x) => t + x.input.length / 2 - 1, 0)} bytes of calls, ${r.chain.reduce((t, x) => t + x.logs.reduce((u, l) => u + l.data.length / 2 - 1, 0), 0)} bytes of events`; s.onThePublicChain = [...new Set([...(s.onThePublicChain ?? []), shape])]; }
    }
    // Every balance of every situation, looked up in the whole of each bank's node. Not those of "every amount": with only two
    // decimals such a number can turn up in a whole database by accident.
    for (const who of ["a", "b"]) {
      const list = rows.filter((r) => r.situation !== "every amount").flatMap((r) => [...wanted(r, who, "before"), ...wanted(r, who, "after")]);
      const count = (node) => (whole[node] ? `${list.filter((v) => whole[node].has(v)).length} of ${list.length}` : "not saved");
      n.wholeNode[`Bank ${who.toUpperCase()}'s balances on its own node`] = count(OWN[who]);
      n.wholeNode[`Bank ${who.toUpperCase()}'s balances on the other bank's node`] = count(OTHER[who]);
      if (whole.bankC) n.wholeNode[`Bank ${who.toUpperCase()}'s balances on the uninvolved bank's node`] = count("bankC");
    }
  }
  return out;
}
if (mode === "tamper") {
  const change = (net, name, f) => (d) => { const p = `${d}/${net}/${name}`, x = load(p); f(x); fs.writeFileSync(p, gzipSync(JSON.stringify(x))); };
  const changes = {
    "Bank A's balance slipped into Bank B's records": change("canton-v1", "straight-payment-1.json.gz", (x) => { x.readers.bankB.push(x.readers.bankA[0]); }),
    "a refusal turned into a success": change("canton-v2", "deadline-passes-1.json.gz", (x) => { Object.values(x.notes)[0].refused = false; }),
    "a balance that did not come back": change("paladin", "takes-the-bonds-back-1.json.gz", (x) => { x.after.a -= 1; }),
    "one situation left out": (d) => fs.rmSync(`${d}/canton-v1/sells-1-bond-2.json.gz`),
  };
  let caught = 0;
  for (const [name, f] of Object.entries(changes)) {
    const copy = fs.mkdtempSync(`${os.tmpdir()}/copy-`);
    fs.cpSync(ROOT, copy, { recursive: true }); f(copy);
    let same = true;
    try { execFileSync("node", ["stress-networks/results.mjs", copy, "check"], { stdio: "ignore" }); } catch { same = false; }
    console.log(same ? "MISSED" : "caught", name); caught += !same;
    fs.rmSync(copy, { recursive: true });
  }
  console.log(`${caught} of ${Object.keys(changes).length} changed copies caught`);
  process.exit(caught === Object.keys(changes).length ? 0 : 1);
}
const now = JSON.stringify(everything(), null, 1) + "\n";
if (mode === "check") { const same = now === fs.readFileSync(`${ROOT}/results.json`, "utf8"); console.log(same ? "ok: the same results come out of the raw records" : "FAIL: other results"); process.exit(same ? 0 : 1); }
fs.writeFileSync(`${ROOT}/results.json`, now);
for (const [net, n] of Object.entries(JSON.parse(now))) {
  for (const [s, v] of Object.entries(n.situations)) console.log(`${net.padEnd(9)} | ${s.padEnd(30)} | ${v.times} times, balances as expected ${v.balancesAsExpected}, other bank saw a balance ${v.otherBankSawABalance}${Object.entries(v.tries).map(([k, t]) => ` | ${k}: ${Array.isArray(t) ? t.join(", ") : `refused ${t.refused}`}`).join("")}`);
  console.log(`${net.padEnd(9)} | whole node: ${JSON.stringify(n.wholeNode)}`);
}
