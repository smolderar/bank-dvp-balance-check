// Rebuilds the results of the stress tests on Canton and Paladin from the raw records.
//   node src/check-stress-networks.mjs             every count again, the controls, and the locked hash on the Rayls testnet
//   node src/check-stress-networks.mjs offline     the same without the testnet
//   node src/check-stress-networks.mjs tamper      changes four copies on purpose; the check has to catch all four
import fs from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";

const ROOT = "data/stress-networks", mode = process.argv[2] ?? "";
const sha = (d) => createHash("sha256").update(d).digest("hex"), read = (f) => JSON.parse(fs.readFileSync(`${ROOT}/${f}`, "utf8"));
const now = () => new Date().toISOString().replace(/\.\d+Z$/, "Z");
const run = (m) => spawnSync("node", ["stress-networks/results.mjs", ROOT, m], { encoding: "utf8" });
if (mode === "tamper") {
  const r = run("tamper"); process.stdout.write(r.stdout);
  fs.writeFileSync("data/stress-networks-tamper.json", JSON.stringify({ at: now(), said: r.stdout.trim().split("\n") }, null, 1) + "\n");
  process.exit(r.status);
}
const lines = [], check = (name, ok) => lines.push({ name, ok: Boolean(ok) });
const anchor = read("anchor.json"), results = read("results.json"), every = read("paladin/every-amount.json"), rows = Object.fromEntries(Object.keys(results).map((n) => [n, read(`${n}/rows.json`)]));
check("the locked hash covers the plan and the scripts", sha(anchor.manifest.join("\n") + "\n") === anchor.manifestSha256);
check(`${anchor.manifest.length} locked files are unchanged`, anchor.manifest.every((l) => { const [h, f] = l.split("  "); return sha(fs.readFileSync(f)) === h; }));
if (mode !== "offline") {
  const { JsonRpcProvider } = await import("ethers");
  const p = new JsonRpcProvider("https://testnet-rpc.rayls.com", undefined, { staticNetwork: true });
  const tx = await p.getTransaction(anchor.tx), block = await p.getBlock(anchor.block);
  check("the hash is on the Rayls testnet", tx?.data === `0x${anchor.manifestSha256}` && tx.blockNumber === anchor.block);
  check("it went there before the first situation", Object.values(rows).flat().every((r) => block.timestamp * 1000 < Date.parse(r.at)));
}
check("the same results come out of the raw records", run("check").status === 0);
for (const [net, n] of Object.entries(results)) {
  const s = Object.values(n.situations);
  check(`${net}: eleven situations, three times each`, s.length === 11 && s.every((x) => x.times === 3));
  check(`${net}: the balances afterwards are what they should be`, s.every((x) => x.balancesAsExpected === 3));
  check(`${net}: everything that must fail did fail`, s.every((x) => Object.values(x.tries).every((t) => Array.isArray(t) || t.refused === 3)));
  check(`${net}: no balance on the other bank's node in any situation`, s.every((x) => x.otherBankSawABalance === 0));
  for (const [k, v] of Object.entries(n.wholeNode)) { const [found, of] = v.split(" of ").map(Number); check(`${net}, whole node: ${k}: ${v}`, of > 0 && found === (k.includes("own node") ? of : 0)); }
}
for (const e of every) check(`every amount, ${e.file[13]}: ${e.reader} looks for ${e.what}: ${e.tries.toLocaleString("en")} tries, ${e.matches} matches, both controls found`, e.onThePublicChain && e.matches === 0 && String(e["control: the same search with the holder's own secret number finds"]) === String(e["what the holder kept"]) && String(e["control: the reader finds what it was paid"]) === String(e["what the reader was paid"]));
for (const l of lines) console.log(l.ok ? "ok  " : "FAIL", l.name);
const passed = lines.filter((l) => l.ok).length;
console.log(`${passed} of ${lines.length} checks passed`);
if (mode !== "offline") fs.writeFileSync("data/stress-networks-check.json", JSON.stringify({ at: now(), passed, of: lines.length, failed: lines.filter((l) => !l.ok).map((l) => l.name) }, null, 1) + "\n");
process.exit(passed === lines.length ? 0 : 1);
