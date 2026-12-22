// All 28 rounds together: does putting every clue side by side sort small balances from large ones?
// Leave-one-out: hide one round, learn from the other 27 what a small and a large round look like on average, guess the hidden one.
// The score is compared with 1,000 reshuffles of the same coins, so luck is counted in.
import fs from "node:fs";
import { PRACTICE, SCORED, coin } from "./coins.mjs";
import { numbers } from "./everyclue.mjs";
import { clues, load } from "./guess.mjs";

const ALL = [...PRACTICE, ...SCORED];
export function together(rounds, about, kind, answer, plant) {
  const seen = ALL.map((i) => {
    const c = clues(rounds[i], about, kind);
    if (plant && answer(i) === "large") plant(c);
    return c;
  });
  const names = [...new Set(seen.flatMap((c) => Object.keys(c)))].sort();
  const mean = (x) => x.reduce((s, v) => s + v, 0) / x.length;
  // Every clue on the same scale (mean 0, spread 1); clues that never change drop out.
  const scaled = names
    .map((n) => {
      const x = seen.map((c) => c[n] ?? 0);
      const m = mean(x);
      const spread = Math.sqrt(mean(x.map((v) => (v - m) ** 2)));
      return spread ? x.map((v) => (v - m) / spread) : null;
    })
    .filter(Boolean);
  const score = (large) => {
    let right = 0;
    const n = { l: large.reduce((t, v) => t + v, 0) };
    n.s = large.length - n.l;
    const sums = scaled.map((x) => x.reduce((t, v, j) => (large[j] ? [t[0] + v, t[1]] : [t[0], t[1] + v]), [0, 0]));
    large.forEach((isLarge, out) => {
      let toLarge = 0;
      let toSmall = 0;
      scaled.forEach((x, k) => {
        const l = (sums[k][0] - (isLarge ? x[out] : 0)) / (n.l - (isLarge ? 1 : 0));
        const s = (sums[k][1] - (isLarge ? 0 : x[out])) / (n.s - (isLarge ? 0 : 1));
        toLarge += (x[out] - l) ** 2;
        toSmall += (x[out] - s) ** 2;
      });
      if (toLarge < toSmall === !!isLarge) right++;
    });
    return right;
  };
  const labels = ALL.map((i) => (answer(i) === "large" ? 1 : 0));
  const right = score(labels);
  const next = numbers(20261222);
  const l = [...labels];
  let asGood = 0;
  for (let t = 0; t < 1000; t++) {
    for (let j = l.length - 1; j > 0; j--) {
      const k = Math.floor(next() * (j + 1));
      [l[j], l[k]] = [l[k], l[j]];
    }
    if (score(l) >= right) asGood++;
  }
  return { clues: names.length, right, of: ALL.length, luckDoesAsWell: asGood / 1000 };
}

if (process.argv[1]?.endsWith("together.mjs")) {
  const reveal = JSON.parse(fs.readFileSync("data/reveal.json", "utf8"));
  if (!reveal.seed) throw new Error("only after the reveal");
  const s = Buffer.from(reveal.seed, "hex");
  const rounds = Object.fromEntries(ALL.map((i) => [i, load(i)]));
  const out = { method: "leave one round out, nearest average over all clues at once", results: {} };
  for (const kind of ["private", "public"]) for (const x of ["A", "B"]) out.results[`${kind} trades, balance of Bank ${x}`] = together(rounds, x, kind, (i) => coin(s, i, kind === "public" ? `${x}-public` : x));
  // What 28 trades add up to for Bank B, from its own side of them.
  const trades = ALL.map((i) => rounds[i].private.bankBReads);
  out.bankBAddsUp = {
    bondsReceived: trades.reduce((n, r) => n + r[0].amount, 0),
    cashPaid: trades.reduce((n, r) => n + r[1].amount, 0),
    mostEverOffered: Math.max(...trades.map((r) => r[0].amount)),
    actualBalancesOfBankA: { lowest: Math.min(...ALL.map((i) => reveal.coins[i].A.balance)), highest: Math.max(...ALL.map((i) => reveal.coins[i].A.balance)) },
  };
  fs.writeFileSync("data/together.json", JSON.stringify(out, null, 1) + "\n");
  console.log(JSON.stringify(out, null, 1));
}
