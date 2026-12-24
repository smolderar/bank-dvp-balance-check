// Looks for the hidden balances themselves in what each node was given: what each bank held before the trade and what it had left.
//   node networks/search.mjs <folder with the rounds> <out.json>     (needs COIN_SECRET, so it runs after the guesses are saved)
// Every number in every record is compared with the four amounts, whatever the field is called.
import fs from "node:fs";
import { PRACTICE, SCORED, BONDS, CASH, target } from "./coins.mjs";
import { given, load } from "./clues.mjs";

const ROOT = process.argv[2] ?? "data/networks";
const out = {};
for (const net of fs.readdirSync(ROOT).filter((d) => fs.existsSync(`${ROOT}/${d}/R40.json.gz`)).sort()) {
  const unit = net.startsWith("canton") ? 1e6 : 1; // Canton writes 45.550000, Paladin 45550000
  out[net] = {};
  for (const i of [...PRACTICE, ...SCORED]) {
    const r = load(`${ROOT}/${net}`, i);
    const a = target(net, i, "A"), b = target(net, i, "B");
    const want = { "Bank A's bonds before": a, "Bank A's bonds left": a - BONDS, "Bank B's cash before": b, "Bank B's cash left": b - CASH, "bonds traded": BONDS, "cash paid": CASH };
    for (const reader of Object.keys(r.readers).concat(r.chain ? ["outside"] : [])) {
      const places = {};
      const walk = (x, path) => {
        if (x === null || x === undefined) return;
        if (typeof x === "object") { for (const [k, y] of Object.entries(x)) walk(y, Array.isArray(x) ? path : `${path}.${/::/.test(k) ? "party" : k}`); return; }
        const text = String(x);
        const v = /^\d{1,18}(\.\d+)?$/.test(text) || /^0x[0-9a-f]{1,16}$/i.test(text) ? Number(x) : NaN;
        if (!Number.isNaN(v)) for (const [name, w] of Object.entries(want)) if (Math.round(v * unit) === w) (places[name] ??= new Set()).add(path);
      };
      for (const rec of given(r, reader)) walk(rec.value, rec.kind);
      const o = (out[net][reader] ??= {});
      for (const name of Object.keys(want)) { const e = (o[name] ??= { rounds: 0, scored: 0, where: [] }); if (places[name]) { e.rounds++; if (SCORED.includes(i)) e.scored++; e.where = [...new Set([...e.where, ...places[name]])]; } }
    }
  }
}
if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify(out, null, 1) + "\n");
for (const [net, rs] of Object.entries(out)) for (const [reader, o] of Object.entries(rs)) console.log(net, reader.padEnd(9), Object.entries(o).map(([k, e]) => `${k}: ${e.rounds}`).join(" | "));
