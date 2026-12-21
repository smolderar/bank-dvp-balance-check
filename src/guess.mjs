// Plays the other bank. It gets everything that bank can see about a trade and guesses: is the hidden balance small or large?
//   node src/guess.mjs            writes data/guesses.json (no answers used beyond the practice rounds)
import fs from "node:fs";
import { PRACTICE, SCORED, coin, seed } from "./coins.mjs";

export const load = (i) => JSON.parse(fs.readFileSync(`data/rounds/R${String(i).padStart(2, "0")}.json`, "utf8"));
const SKIP = new Set(["hash", "block", "time", "from"]);

// about: "A" (played by Bank B) or "B" (played by Bank A). kind: "private" or "public".
export function clues(round, about, kind) {
  const v = round[kind];
  const out = {};
  for (const [name, tx] of Object.entries(v.txs)) for (const [k, x] of Object.entries(tx)) if (!SKIP.has(k)) out[`${name}.${k}`] = Number(x);
  if (v.txs.split) out["seconds from split to offer"] = v.txs.offer.time - v.txs.split.time;
  out["seconds from offer to settlement"] = v.settleSeconds;
  out["messages in the trade"] = v.messages?.length ?? 0;
  if (kind === "private" && about === "A") for (const m of v.bankBReads) if (m.id.startsWith("offer.") && m.amount !== undefined) out[`opened ${m.id}`] = m.amount;
  if (kind === "public") out["balance read from the token contract"] = about === "A" ? v.bankABonds : v.bankBCash;
  return out;
}

// The rule, fixed in advance: on the practice rounds, find the single clue and cut-off that sorts small from large best
// (ties: first in alphabetical order). Then use only that clue on the scored rounds.
// If no clue differs at all between the practice rounds, it answers "large" every time.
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
const other = (x) => (x === "large" ? "small" : "large");
export const guess = (rule, c) => ((c[rule.name] ?? 0) > rule.cut ? rule.above : other(rule.above));

export function play(rounds, about, kind, answer, plant) {
  const see = (i) => {
    const c = clues(rounds[i], about, kind);
    if (plant) c["accept.gasLimit"] += answer(i) === "large" ? 1000 : 0;
    return c;
  };
  const rule = learn(PRACTICE.map((i) => ({ clues: see(i), answer: answer(i) })));
  return { rule, guesses: Object.fromEntries(SCORED.map((i) => [i, rule ? guess(rule, see(i)) : "large"])) };
}

if (process.argv[1].endsWith("guess.mjs")) {
  const s = seed();
  const rounds = Object.fromEntries([...PRACTICE, ...SCORED].map((i) => [i, load(i)]));
  const out = { madeAt: new Date().toISOString().replace(/\.\d+Z$/, "Z"), practiceRounds: PRACTICE, scoredRounds: SCORED };
  for (const kind of ["private", "public"])
    for (const about of ["A", "B"]) out[`${kind} trades, balance of Bank ${about}`] = play(rounds, about, kind, (i) => coin(s, i, kind === "public" ? `${about}-public` : about));
  fs.writeFileSync("data/guesses.json", JSON.stringify(out, null, 2) + "\n");
}
