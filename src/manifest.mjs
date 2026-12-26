// The SHA-256 of every evidence file in this repo, and one hash of that list on the Rayls testnet.
//   sha256sum -c data/SHA256SUMS.txt   checks every file (without the tool: node src/manifest.mjs)
//   node src/manifest.mjs tamper       flips one bit in a copy of every file, in memory; the check must notice each one
//   node src/manifest.mjs write        makes the list and sends its hash to the testnet
import fs from "node:fs";
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";

const LIST = "data/SHA256SUMS.txt", NOTE = "data/SHA256SUMS.json";
const WHAT = ["contracts", "data", "local", "networks", "src", "stress-networks", "COVERAGE.md", "PLAN.md", "PLAN-ADDENDUM*.md"];
const sha256 = (b) => createHash("sha256").update(b).digest("hex");
const mode = process.argv[2];

if (mode === "write") {
  const files = execSync(`git ls-files -- ${WHAT.map((w) => `"${w}"`).join(" ")}`, { encoding: "utf8", maxBuffer: 1e8 })
    .trim().split("\n").filter((f) => f !== LIST && f !== NOTE).sort();
  fs.writeFileSync(LIST, files.map((f) => `${sha256(fs.readFileSync(f))}  ${f}\n`).join(""));
  const B = await import("./bank.mjs"), hash = sha256(fs.readFileSync(LIST)), from = B.funder();
  const tx = await from.sendTransaction({ to: from.address, value: 0, data: `0x${hash}` });
  const { blockNumber } = await tx.wait(), { timestamp } = await B.provider.getBlock(blockNumber);
  const at = new Date(timestamp * 1000).toISOString().replace(".000Z", "Z");
  fs.writeFileSync(NOTE, JSON.stringify({ files: files.length, listSha256: hash, tx: tx.hash, block: blockNumber, at }, null, 2) + "\n");
}

const want = fs.readFileSync(LIST, "utf8").trim().split("\n").map((l) => [l.slice(0, 64), l.slice(66)]);
if (mode === "tamper") {
  let caught = 0;
  for (const [hash, f] of want) {
    const copy = Buffer.from(fs.readFileSync(f));
    if (copy.length) copy[copy.length >> 1] ^= 1;
    if (copy.length && sha256(copy) !== hash) caught++;
  }
  console.log(`${caught} of ${want.length} changed copies caught`);
  process.exit(caught === want.length ? 0 : 1);
}
const wrong = want.filter(([hash, f]) => !fs.existsSync(f) || sha256(fs.readFileSync(f)) !== hash);
const note = JSON.parse(fs.readFileSync(NOTE, "utf8")), list = sha256(fs.readFileSync(LIST)) === note.listSha256;
console.log(`${want.length - wrong.length} of ${want.length} files match; the list ${list ? "matches" : "does not match"} the hash in ${note.tx}`);
for (const [, f] of wrong) console.log("changed or missing:", f);
process.exit(wrong.length || !list ? 1 : 0);
