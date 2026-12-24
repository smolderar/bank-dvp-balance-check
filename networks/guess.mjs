// Every reader plays the same game: from what its own node was given, is the other side's hidden balance small or large?
//   node networks/guess.mjs <folder with the rounds> <out.json>
// The rule is the one of src/guess.mjs: on 20 practice trades find the one clue and cut-off that sorts best, then use only that on 20.
import fs from "node:fs";
import { PRACTICE, SCORED, coin } from "./coins.mjs";
import { clues, given, load } from "./clues.mjs";

const other = (x) => (x === "large" ? "small" : "large");
export function learn(examples) {
  const names = [...new Set(examples.flatMap((e) => Object.keys(e.clues)))].sort();
  let best = null;
  for (const name of names) {
    const xs = [...new Set(examples.map((e) => e.clues[name] ?? 0))].sort((a, b) => a - b);
    for (let j = 0; j + 1 < xs.length; j++) {
      const cut = (xs[j] + xs[j + 1]) / 2;
      for (const above of ["large", "small"]) {
        const right = examples.filter((e) => ((e.clues[name] ?? 0) > cut ? above : other(above)) === e.answer).length;
        if (!best || right > best.right) best = { name, cut, above, right };
      }
    }
  }
  return best;
}
export const answer = (rule, c) => ((c[rule.name] ?? 0) > rule.cut ? rule.above : other(rule.above));

const ROOT = process.argv[2] ?? "data/networks";
const out = { madeAt: new Date().toISOString().replace(/\.\d+Z$/, "Z"), practice: PRACTICE, scored: SCORED, networks: {} };
for (const net of fs.readdirSync(ROOT).filter((d) => fs.existsSync(`${ROOT}/${d}/R40.json.gz`)).sort()) {
  const rounds = Object.fromEntries([...PRACTICE, ...SCORED].map((i) => [i, load(`${ROOT}/${net}`, i)]));
  const readers = Object.keys(rounds[1].readers).concat(rounds[1].chain ? ["outside"] : []);
  out.networks[net] = {};
  for (const reader of readers) {
    const c = Object.fromEntries(Object.entries(rounds).map(([i, r]) => [i, clues(given(r, reader))]));
    for (const about of ["A", "B"]) {
      // A node that was given nothing has nothing to guess from, so it gets no rule and no guesses.
      const nothing = !Object.values(rounds).some((r) => given(r, reader).length);
      const rule = nothing ? null : learn(PRACTICE.map((i) => ({ clues: c[i], answer: coin(net, i, about) })));
      out.networks[net][`${reader} about Bank ${about}`] = { clues: Object.keys(c[1]).length, rule, guesses: rule ? Object.fromEntries(SCORED.map((i) => [i, answer(rule, c[i])])) : {} };
    }
  }
}
fs.writeFileSync(process.argv[3] ?? "data/networks/guesses.json", JSON.stringify(out, null, 1) + "\n");
