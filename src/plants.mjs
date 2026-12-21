// Planted clues of several sizes, to show how small a leak the guessing script can still find (see PLAN-ADDENDUM.md).
import { PRACTICE, SCORED } from "./coins.mjs";
import { everyClue } from "./everyclue.mjs";
import { clues, guess, learn } from "./guess.mjs";

export const PLANTS = {
  "one extra byte of call data": (c) => (c["accept.callDataBytes"] += 1),
  "1,000 gas": (c) => (c["accept.gasLimit"] += 1000),
  "10,000 gas": (c) => (c["accept.gasLimit"] += 10000),
  "100,000 gas": (c) => (c["accept.gasLimit"] += 100000),
};

// Runs one planted clue through both tests.
export function playPlanted(rounds, about, answer, plant) {
  const see = (i) => {
    const c = clues(rounds[i], about, "private");
    if (answer(i) === "large") plant(c);
    return c;
  };
  const rule = learn(PRACTICE.map((i) => ({ clues: see(i), answer: answer(i) })));
  const right = SCORED.filter((i) => (rule ? guess(rule, see(i)) : "large") === answer(i)).length;
  return { guessing: { clueUsed: rule?.name ?? "none", right, of: SCORED.length }, everyClue: everyClue(rounds, about, answer, plant) };
}
