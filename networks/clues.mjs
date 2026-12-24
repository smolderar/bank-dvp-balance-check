// Turns whatever a reader was given in one trade into plain numbers, without knowing what any of them means.
//   For every field that holds a number: its six largest and six smallest different values and how often it occurs.
//   Plus the number of records, their size and the time between them.
import fs from "node:fs";
import { gunzipSync } from "node:zlib";
export const load = (dir, i) => JSON.parse(gunzipSync(fs.readFileSync(`${dir}/R${String(i).padStart(2, "0")}.json.gz`)));

const NUMBER = /^-?\d{1,30}(\.\d+)?$/;
const HEX = /^0x[0-9a-f]{1,64}$/i;
// Names that differ in every trade without saying anything about an amount: identifiers, hashes, keys, clock times.
const ID = /(^|\.)(offset|nodeId|lastDescendantNodeId|block|hash|id|salt|serial|_id)$|cid|contractId|updateId|commandId|traceContext|Blob|effectiveAt|recordTime|createdAt|created$|time$|settleAt|Before|requestedAt|offeredAt|settlementDeadline|expiresAt|topics|from$|to$|owner|address/i;

export function clues(records) {
  const out = {};
  const add = (k, v) => { const o = (out[k] ??= { n: 0, seen: new Set() }); o.n++; o.seen.add(v); };
  const walk = (x, path) => {
    if (x === null || x === undefined) return;
    if (Array.isArray(x)) { add(`${path} (length)`, x.length); for (const y of x) walk(y, path); return; }
    if (typeof x === "object") { for (const [k, y] of Object.entries(x)) walk(y, path ? `${path}.${/::/.test(k) ? "party" : k}` : k); return; }
    if (ID.test(path)) return;
    if (typeof x === "number") add(path, x);
    else if (typeof x === "string") { if (NUMBER.test(x) || (HEX.test(x) && x.length < 40)) add(path, Number(x)); else if (/^0x/.test(x)) add(`${path} (bytes)`, (x.length - 2) / 2); }
  };
  for (const r of records) walk(r.value, r.kind);
  const flat = {};
  for (const [k, o] of Object.entries(out)) {
    const v = [...o.seen].sort((a, b) => a - b);
    for (let i = 0; i < Math.min(6, v.length); i++) { flat[`${k}, number ${i + 1} from the bottom`] = v[i]; flat[`${k}, number ${i + 1} from the top`] = v[v.length - 1 - i]; }
    flat[`${k}, how often`] = o.n; flat[`${k}, different values`] = v.length;
  }
  flat["records"] = records.length;
  flat["bytes in all"] = records.reduce((s, r) => s + JSON.stringify(r.value).length, 0);
  const at = records.map((r) => r.at).filter(Boolean).sort((a, b) => a - b);
  for (let i = 1; i < at.length; i++) flat[`seconds between record ${i} and ${i + 1}`] = at[i] - at[i - 1];
  return flat;
}

// What one reader was given in one trade, as a list of records. "outside" means: only what anybody can see.
export function given(round, reader) {
  if (round.network.startsWith("canton")) {
    return round.readers[reader].map((t) => ({ kind: "tx", at: Date.parse(t.recordTime) / 1000, value: { events: t.events.map((e) => { const [k, v] = Object.entries(e)[0]; return { [`${k}.${v.templateId.split(":").pop()}${v.choice ? `.${v.choice}` : ""}`]: { ...v, createdEventBlob: undefined } }; }), traffic: t.paidTrafficCost } }));
  }
  const chain = round.chain.map((t) => ({ kind: "public transaction", at: t.time, value: { gasUsed: t.gasUsed, input: t.input, logs: t.logs.map((l) => ({ data: l.data })) } }));
  return [...(round.readers[reader] ?? []).map((s) => ({ kind: `state ${s.token} ${s.schema.split("(")[0]}`, at: Date.parse(s.created) / 1000, value: s.data })), ...chain];
}
