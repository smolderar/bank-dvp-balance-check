// A second look at every clue, over all rounds of all runs on Canton and Paladin together.
//   node src/every-clue-networks.mjs        writes data/networks-every-clue.json
// For each reader: the clue that sorts all rounds best, and how often the best clue does as well when the coins are reshuffled.
import fs from "node:fs";
import { createHash } from "node:crypto";
import { clues, given, load } from "../networks/clues.mjs";

const RUNS = fs.readdirSync("data").filter((d) => /^networks/.test(d) && fs.existsSync(`data/${d}/results.json`)).sort();
const TIMES = 1000;
const out = { runs: RUNS, reshuffled: TIMES, readers: {} };
const guesses = Object.fromEntries(RUNS.map((d) => [d, JSON.parse(fs.readFileSync(`data/${d}/guesses.json`, "utf8")).networks]));

for (const net of Object.keys(guesses[RUNS[0]])) for (const key of Object.keys(guesses[RUNS[0]][net])) {
  const [reader, bank] = key.split(" about Bank ");
  if (!guesses[RUNS[0]][net][key].rule) continue; // was given nothing
  const rounds = [];
  for (const d of RUNS) {
    process.env.COIN_SECRET = JSON.parse(fs.readFileSync(`data/${d}/results.json`, "utf8")).secret;
    const { coin } = await import(`../networks/coins.mjs?${d}`);
    for (let i = 1; i <= 40; i++) rounds.push({ large: coin(net, i, bank) === "large", clues: clues(given(load(`data/${d}/${net}`, i), reader)) });
  }
  // One bit per round and possible cut-off, so that reshuffling is quick.
  const cuts = [];
  for (const name of new Set(rounds.flatMap((r) => Object.keys(r.clues)))) {
    const v = rounds.map((r) => r.clues[name] ?? 0), steps = [...new Set(v)].sort((a, b) => a - b);
    for (let j = 0; j + 1 < steps.length; j++) cuts.push({ name, above: v.map((x) => x > (steps[j] + steps[j + 1]) / 2) });
  }
  const best = (large) => { let top = { right: 0 }; for (const c of cuts) { let n = 0; for (let i = 0; i < large.length; i++) if (c.above[i] === large[i]) n++; const right = Math.max(n, large.length - n); if (right > top.right) top = { right, name: c.name }; } return top; };
  const coins = rounds.map((r) => r.large), found = best(coins);
  let asGood = 0;
  for (let k = 0; k < TIMES; k++) {
    const order = coins.map((c, i) => [createHash("sha256").update(`${net}/${key}/${k}/${i}`).digest("hex"), c]).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map((x) => x[1]);
    if (best(order).right >= found.right) asGood++;
  }
  out.readers[`${net}: ${key}`] = { rounds: rounds.length, large: coins.filter(Boolean).length, clues: new Set(cuts.map((c) => c.name)).size, best: found.name, right: found.right, "reshuffled coins do as well": `${((100 * asGood) / TIMES).toFixed(1)}%` };
  console.log(`${net}: ${key}`.padEnd(40), `best clue right ${found.right} of ${rounds.length} (${found.name.slice(0, 70)}), reshuffled coins do as well ${((100 * asGood) / TIMES).toFixed(1)}%`);
}
fs.writeFileSync("data/networks-every-clue.json", JSON.stringify(out, null, 1) + "\n");
