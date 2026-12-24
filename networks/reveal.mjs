// Opens the hidden coins, counts how often each reader was right and writes data/networks/results.json.
//   COIN_SECRET=... node networks/reveal.mjs
import fs from "node:fs";
import { PRACTICE, SCORED, coin, seedHash } from "./coins.mjs";

const D = process.argv[2] ?? "data/networks";
const read = (f) => JSON.parse(fs.readFileSync(`${D}/${f}`, "utf8"));
const g = read("guesses.json"), trade = read("search.json"), whole = read("nodes.json"), anchor = read("anchor.json");
if (!anchor.manifest.some((l) => l.startsWith(seedHash()))) throw new Error("this is not the random number that was locked in");
const out = { secret: process.env.COIN_SECRET.trim(), secretSha256: seedHash(), locked: { tx: anchor.tx, at: anchor.at }, guessedAt: g.madeAt, networks: {} };
for (const [net, readers] of Object.entries(g.networks)) {
  const n = (out.networks[net] = { coins: Object.fromEntries(["A", "B"].map((b) => [`Bank ${b} large, of 20 scored`, SCORED.filter((i) => coin(net, i, b) === "large").length])), readers: {} });
  for (const [key, r] of Object.entries(readers)) {
    const [reader, bank] = key.split(" about Bank ");
    const what = bank === "A" ? "Bank A's bonds" : "Bank B's cash";
    n.readers[key] = {
      right: r.rule ? SCORED.filter((i) => r.guesses[i] === coin(net, i, bank)).length : null, of: SCORED.length,
      clues: r.clues, clue: r.rule?.name ?? "nothing was given to this node", practice: r.rule ? `${r.rule.right} of ${PRACTICE.length}` : null,
      foundInTheTrade: `${trade[net][reader][`${what} left`].rounds} of 40`,
      foundInTheWholeNode: whole[net][reader] ? `${whole[net][reader][`${what} left`]} of 40` : null,
    };
  }
}
fs.writeFileSync(`${D}/results.json`, JSON.stringify(out, null, 1) + "\n");
for (const [net, n] of Object.entries(out.networks)) for (const [k, r] of Object.entries(n.readers)) console.log(net.padEnd(10), k.padEnd(23), r.right === null ? "given nothing      " : `${String(r.right).padStart(2)} of 20 right     `, `leftover found in the trade: ${r.foundInTheTrade}, in the whole node: ${r.foundInTheWholeNode ?? "-"}`);
