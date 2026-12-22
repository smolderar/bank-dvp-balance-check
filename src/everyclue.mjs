// A second look, after the coins are opened: could any single clue have sorted small from large, over all 28 rounds?
// The best clue is compared with 10,000 reshuffles of the same coins (a permutation test), so luck is counted in.
import { PRACTICE, SCORED } from "./coins.mjs";
import { clues } from "./guess.mjs";

const ALL = [...PRACTICE, ...SCORED];

// Small fixed generator, so the check gives the same number everywhere.
export function numbers(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function everyClue(rounds, about, answer, plant, shuffles = 10000) {
  const seen = ALL.map((i) => {
    const c = clues(rounds[i], about, "private");
    if (plant && answer(i) === "large") plant(c);
    return c;
  });
  const names = [...new Set(seen.flatMap((c) => Object.keys(c)))].sort();
  const sorted = names.map((name) => {
    const x = seen.map((c) => c[name] ?? 0);
    const order = x.map((_, j) => j).sort((p, q) => x[p] - x[q]);
    const cuts = order.map((j, k) => k + 1 < order.length && x[order[k + 1]] !== x[j]);
    return { name, order, cuts, differs: cuts.some(Boolean) };
  });
  const moving = sorted.filter((s) => s.differs);
  const best = (labels) => {
    const large = labels.reduce((n, v) => n + v, 0);
    let top = { right: Math.max(large, labels.length - large), name: "no clue needed" };
    for (const { name, order, cuts } of moving) {
      let below = 0;
      for (let k = 0; k < order.length; k++) {
        below += labels[order[k]];
        if (!cuts[k]) continue;
        const right = k + 1 - below + (large - below);
        const r = Math.max(right, labels.length - right);
        if (r > top.right) top = { right: r, name };
      }
    }
    return top;
  };
  const labels = ALL.map((i) => (answer(i) === "large" ? 1 : 0));
  const real = best(labels);
  const next = numbers(20261221);
  let asGood = 0;
  const l = [...labels];
  for (let n = 0; n < shuffles; n++) {
    for (let j = l.length - 1; j > 0; j--) {
      const k = Math.floor(next() * (j + 1));
      [l[j], l[k]] = [l[k], l[j]];
    }
    if (best(l).right >= real.right) asGood++;
  }
  return { clues: names.length, neverChange: names.length - moving.length, bestClue: real.name, right: real.right, of: ALL.length, luckDoesAsWell: Math.round((asGood / shuffles) * 1000) / 1000 };
}
