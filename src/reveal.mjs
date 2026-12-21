// Opens the coins after the guesses are committed, and scores them.
import fs from "node:fs";
import { execSync } from "node:child_process";
import { PRACTICE, SCORED, coin, seed, sha256, target } from "./coins.mjs";
import { load } from "./guess.mjs";
import { everyClue } from "./everyclue.mjs";
import { PLANTS, playPlanted } from "./plants.mjs";

const guesses = JSON.parse(fs.readFileSync("data/guesses.json", "utf8"));
const committed = execSync("git log -1 --format=%H,%cI -- data/guesses.json").toString().trim();
if (!committed) throw new Error("the guesses must be committed before the reveal");
const anchor = JSON.parse(fs.readFileSync("data/anchor.json", "utf8"));
const s = seed();
if (!anchor.manifest.some((l) => l.startsWith(sha256(s)))) throw new Error("this is not the seed in the anchor");

const rounds = Object.fromEntries([...PRACTICE, ...SCORED].map((i) => [i, load(i)]));
const score = (g, side) => SCORED.filter((i) => g[i] === coin(s, i, side)).length;
const scores = {};
for (const kind of ["private", "public"])
  for (const about of ["A", "B"]) {
    const side = kind === "public" ? `${about}-public` : about;
    const key = `${kind} trades, balance of Bank ${about}`;
    scores[key] = { right: score(guesses[key].guesses, side), of: SCORED.length, clueUsed: guesses[key].rule?.name ?? "none" };
  }
const planted = {};
for (const [name, plant] of Object.entries(PLANTS)) for (const about of ["A", "B"]) planted[`${name}, balance of Bank ${about}`] = playPlanted(rounds, about, (i) => coin(s, i, about), plant);
const secondLook = Object.fromEntries(["A", "B"].map((x) => [`balance of Bank ${x}`, everyClue(rounds, x, (i) => coin(s, i, x))]));
const num = (v) => Number(v / 10n ** 16n) / 100;
const inside = ["A", "B"].every((x) => scores[`private trades, balance of Bank ${x}`].right >= 6 && scores[`private trades, balance of Bank ${x}`].right <= 14 && secondLook[`balance of Bank ${x}`].luckDoesAsWell > 0.05);
if (!inside) {
  fs.writeFileSync("data/reveal.json", JSON.stringify({ status: "being checked" }, null, 2) + "\n");
  process.exit(1);
}
const all = [...PRACTICE, ...SCORED];
fs.writeFileSync(
  "data/reveal.json",
  JSON.stringify(
    {
      seed: s.toString("hex"),
      seedSha256: sha256(s),
      guessesCommit: committed.split(",")[0],
      guessesCommittedAt: committed.split(",")[1],
      chanceRange95: [6, 14],
      scores,
      secondLook,
      planted,
      coins: Object.fromEntries(all.map((i) => [i, Object.fromEntries(["A", "B", "A-public", "B-public"].map((x) => [x, { coin: coin(s, i, x), balance: num(target(s, i, x)) }]))])),
    },
    null,
    1,
  ) + "\n",
);
console.log(scores, secondLook, JSON.stringify(planted, null, 1));
