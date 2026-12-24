// Shared by the Canton and the Paladin situations: random balances, refusals, and the search through what each node was given.
import fs from "node:fs";
import { randomInt } from "node:crypto";
import { gzipSync } from "node:zlib";

export const BONDS = 10e6, CASH = 1000e6; // amounts have six decimals
export const dec = (n) => (n / 1e6).toFixed(6);
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Random to the last of the six decimals, so that a balance can't turn up in the data by accident.
export function balance(kind, asset) {
  if (typeof kind === "number") return kind;
  const [lo, hi] = { bonds: { small: [40, 60], large: [4100, 6000], cents: [40, 6000] }, cash: { small: [4000, 6000], large: [410000, 600000], short: [300, 500], cents: [1100, 6000] } }[asset][kind];
  if (kind === "cents") return randomInt(lo * 100, hi * 100) * 1e4; // whole cents, so that every possible amount can be tried
  let v; do v = randomInt(lo * 1e6, hi * 1e6); while (v % 10 === 0); return v;
}
export function parts(total, n) { const p = []; for (let i = 1; i < n; i++) p.push(Math.floor(total / n) - randomInt(1, 1e5)); return [...p, total - p.reduce((s, x) => s + x, 0)]; }
export const left = (before, [a, b]) => ({ a: before.a - a, b: before.b - b });
// Tries something that should not work and keeps the answer, without the long party names.
export async function refused(f) {
  try { await f(); return { refused: false }; } catch (e) {
    const m = `${e.message} ${JSON.stringify(e.response?.data?.error ?? "")}`.replace(/::1220[0-9a-f]+/g, "").replace(/\b00[0-9a-f]{60,}\b/g, "(id)");
    const said = /"cause":"(.*?)(?:","correlationId|$)/s.exec(m)?.[1] ?? m; // Canton puts its reason there; Paladin answers in one line
    return { refused: true, answer: said.replace(/^.*error category \d+\): /s, "").replace(/\\n/g, " ").replace(/\\"/g, '"').slice(0, 240) };
  }
}

// Every number in a set of records, whatever its field is called. unit: Canton writes 45.550000, Paladin 45550000.
export function numbers(records, unit) {
  const found = new Set();
  const walk = (x) => {
    if (x === null || x === undefined) return;
    if (typeof x === "object") return Object.values(x).forEach(walk);
    const t = String(x);
    if (/^\d{1,18}(\.\d+)?$/.test(t) || /^0x[0-9a-f]{1,16}$/i.test(t)) found.add(Math.round(Number(t) * unit));
  };
  walk(records);
  return found;
}
// The kinds of records in a set, in order, without their contents: the outline of what a node was given.
export const outline = (net, records) => (net === "paladin" ? records.map((s) => s.schema.replace(/^type=(\w+).*$/, "$1")).sort()
  : records.flatMap((t) => t.events.map((e) => { const [k, v] = Object.entries(e)[0]; return `${k.replace("Event", "")} ${(v.templateId ?? "").split(":").pop()}${v.choice ? ` ${v.choice}` : ""}`; })));
// What to look for: a bank's balance before or after. Five pieces are looked for one by one, because their sum is written nowhere.
// A balance that equals the trade itself (or nothing) says nothing about who saw it, so it is left out.
export const wanted = (row, who, when) => (when === "before" && who === "a" && row.pieces ? row.pieces : [row[when][who]]).filter((v) => v !== 0 && !row.moves.includes(v));
export function judge(net, row, readers) {
  const unit = net === "paladin" ? 1 : 1e6;
  const own = { a: "bankA", b: "bankB" }, r = {};
  for (const [reader, records] of Object.entries(readers)) {
    const n = numbers(records, unit);
    r[reader] = { records: outline(net, records).length };
    for (const who of ["a", "b"]) for (const when of ["before", "after"]) {
      const look = wanted(row, who, when);
      if (look.length) r[reader][`${who === "a" ? "Bank A" : "Bank B"} ${when}`] = look.some((v) => n.has(v));
    }
  }
  return { settled: row.moves.some((m) => m > 0), asExpected: JSON.stringify(row.after) === JSON.stringify(row.expected), given: r,
    otherBankSaw: Object.entries(own).some(([who, bank]) => Object.entries(r).some(([reader, v]) => reader === (bank === "bankA" ? "bankB" : "bankA") && (v[`Bank ${who.toUpperCase()} before`] || v[`Bank ${who.toUpperCase()} after`]))) };
}
export function record(net, nodes) {
  const dir = `${process.env.DATA ?? "data/stress-networks"}/${net}`;
  fs.mkdirSync(dir, { recursive: true });
  const rows = [];
  return {
    add(row, raw) {
      const j = judge(net, row, raw.readers), file = `${row.situation.replace(/[^a-z0-9]+/gi, "-")}-${row.repeat}.json.gz`;
      fs.writeFileSync(`${dir}/${file}`, gzipSync(JSON.stringify({ network: net, ...row, ...raw })));
      rows.push({ ...row, ...j, file });
      console.log(`${net} | ${row.situation} ${row.repeat} | ${j.asExpected ? "balances as expected" : `BALANCES ${JSON.stringify(row.after)} instead of ${JSON.stringify(row.expected)}`} | the other bank's node ${j.otherBankSaw ? "HAS a balance" : "has no balance"} | ${Object.entries(row.notes).map(([k, v]) => `${k}: ${typeof v === "object" ? (v.refused ? `refused (${v.answer.slice(0, 110)})` : "NOT REFUSED") : v}`).join("; ")}`);
      fs.writeFileSync(`${dir}/rows.json`, JSON.stringify(rows, null, 1) + "\n");
    },
    close(all) { for (const n of nodes) if (all?.[n]) fs.writeFileSync(`${dir}/node-${n}.json.gz`, gzipSync(JSON.stringify(all[n]))); console.log(`${net}: ${rows.length} trades or attempts saved`); },
  };
}
