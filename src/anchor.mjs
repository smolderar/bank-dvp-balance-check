// Writes one hash on the Rayls testnet that covers the plan, the scripts it names and the hidden seed.
import fs from "node:fs";
import * as B from "./bank.mjs";
import { seed, sha256 } from "./coins.mjs";

const files = ["PLAN.md", "src/bank.mjs", "src/chain.mjs", "src/coins.mjs", "src/guess.mjs", "src/round.mjs", "src/rounds.mjs", "contracts/PublicDvp.sol"];
const manifest = [...files.map((f) => `${sha256(fs.readFileSync(f))}  ${f}`), `${sha256(seed())}  the hidden seed (32 bytes)`].join("\n") + "\n";
const f = B.funder();
const tx = await f.sendTransaction({ to: f.address, value: 0, data: `0x${sha256(manifest)}` });
const r = await tx.wait();
const block = await B.provider.getBlock(r.blockNumber);
fs.writeFileSync("data/anchor.json", JSON.stringify({ manifest: manifest.trim().split("\n"), manifestSha256: sha256(manifest), tx: tx.hash, block: r.blockNumber, at: new Date(block.timestamp * 1000).toISOString().replace(".000Z", "Z") }, null, 2) + "\n");
console.log(tx.hash);
