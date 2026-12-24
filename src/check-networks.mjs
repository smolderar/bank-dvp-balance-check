// Rebuilds the results of the Canton and Paladin runs from the saved rounds.
//   node src/check-networks.mjs             every guess, score and search again, plus the locked hash on the Rayls testnet
//   node src/check-networks.mjs offline     the same without the testnet
//   node src/check-networks.mjs tamper      changes five copies on purpose; the check has to catch all five
import fs from "node:fs";
import os from "node:os";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { gunzipSync, gzipSync } from "node:zlib";

const mode = process.argv[2] ?? "";
const sha = (d) => createHash("sha256").update(d).digest("hex");
const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const RUNS = fs.readdirSync("data").filter((d) => /^networks/.test(d) && fs.existsSync(`data/${d}/results.json`)).sort().map((d) => `data/${d}`);
const lines = [];
const check = (name, ok) => lines.push({ name, ok });

async function verify(run, online) {
  const anchor = read(`${run}/anchor.json`), saved = read(`${run}/results.json`);
  const text = anchor.manifest.join("\n") + "\n";
  check(`${run}: the locked hash covers the plan, the scripts and the coins`, sha(text) === anchor.manifestSha256);
  for (const l of anchor.manifest.slice(0, -1)) { const [h, f] = l.split("  "); if (sha(fs.readFileSync(f)) !== h) check(`${run}: ${f} is the file that was locked`, false); }
  check(`${run}: ${anchor.manifest.length - 1} locked files are unchanged`, anchor.manifest.slice(0, -1).every((l) => { const [h, f] = l.split("  "); return sha(fs.readFileSync(f)) === h; }));
  check(`${run}: the coins come from the locked random number`, anchor.manifest.at(-1).startsWith(sha(Buffer.from(saved.secret, "hex"))));
  if (online) {
    const { JsonRpcProvider } = await import("ethers");
    const p = new JsonRpcProvider("https://testnet-rpc.rayls.com", undefined, { staticNetwork: true });
    const tx = await p.getTransaction(anchor.tx), block = await p.getBlock(anchor.block);
    check(`${run}: the hash is on the Rayls testnet`, tx?.data === `0x${anchor.manifestSha256}` && tx.blockNumber === anchor.block);
    check(`${run}: it went there before the first round`, block.timestamp * 1000 < Date.parse(JSON.parse(gunzipSync(fs.readFileSync(`${run}/canton-v1/R01.json.gz`))).at));
  }
  // Everything again from the saved rounds, in a fresh folder.
  const tmp = fs.mkdtempSync(`${os.tmpdir()}/again-`);
  const env = { ...process.env, COIN_SECRET: saved.secret };
  fs.copyFileSync(`${run}/anchor.json`, `${tmp}/anchor.json`);
  for (const s of ["guess", "search", "nodes"]) execFileSync("node", [`networks/${s}.mjs`, run, `${tmp}/${{ guess: "guesses", search: "search", nodes: "nodes" }[s]}.json`], { env, stdio: "ignore" });
  execFileSync("node", ["networks/reveal.mjs", tmp], { env, stdio: "ignore" });
  const same = (f, skip) => { const [a, b] = [read(`${run}/${f}`), read(`${tmp}/${f}`)]; for (const k of skip) { delete a[k]; delete b[k]; } return JSON.stringify(a) === JSON.stringify(b); };
  check(`${run}: every guess comes out the same`, same("guesses.json", ["madeAt"]));
  check(`${run}: every trade searched again`, same("search.json", []));
  check(`${run}: every node searched again`, same("nodes.json", []));
  check(`${run}: every score comes out the same`, same("results.json", ["guessedAt"]));
  fs.rmSync(tmp, { recursive: true });
  // The controls of the plan.
  for (const [net, n] of Object.entries(saved.networks)) {
    for (const b of ["A", "B"]) { const r = n.readers[`bank${b} about Bank ${b}`]; check(`${run}, ${net}: Bank ${b}'s own node knows its balance`, r.right >= 18 && r.foundInTheTrade === "40 of 40" && r.foundInTheWholeNode === "40 of 40"); }
    const decoys = Object.values(read(`${run}/nodes.json`)[net]).reduce((s, v) => s + v["decoys (amounts never used, of 80)"], 0);
    check(`${run}, ${net}: no amount was found that was never used`, decoys === 0);
  }
}

if (mode === "tamper") {
  const run = RUNS[0], cwd = process.cwd();
  const edit = (f, g) => { const x = read(f); g(x); fs.writeFileSync(f, JSON.stringify(x, null, 1) + "\n"); };
  const other = { large: "small", small: "large" };
  const changes = {
    "one guess turned round": (d) => edit(`${d}/guesses.json`, (x) => { const g = x.networks["canton-v1"]["bankB about Bank A"].guesses; g[21] = other[g[21]]; }),
    "one score made better": (d) => edit(`${d}/results.json`, (x) => { x.networks.paladin.readers["bankB about Bank A"].right += 1; }),
    "Bank A's balance slipped into Bank B's node": (d) => { const f = `${d}/paladin/R30.json.gz`, x = JSON.parse(gunzipSync(fs.readFileSync(f))); x.readers.bankB.push(x.readers.bankA.find((s) => s.schema.includes("NotoCoin") && s.data.amount !== "10000000")); fs.writeFileSync(f, gzipSync(JSON.stringify(x))); },
    "another random number": (d) => edit(`${d}/results.json`, (x) => { x.secret = sha(x.secret); }),
    "one line of the plan changed": (d) => fs.appendFileSync(`${d}/../../PLAN-ADDENDUM-6.md`, "\n"),
  };
  let caught = 0;
  for (const [name, change] of Object.entries(changes)) {
    const copy = fs.mkdtempSync(`${os.tmpdir()}/copy-`);
    fs.cpSync("networks", `${copy}/networks`, { recursive: true, filter: (f) => !/node_modules|abis/.test(f) });
    fs.cpSync("src/check-networks.mjs", `${copy}/src/check-networks.mjs`); fs.cpSync("PLAN-ADDENDUM-6.md", `${copy}/PLAN-ADDENDUM-6.md`); fs.cpSync(run, `${copy}/${run}`, { recursive: true });
    change(`${copy}/${run}`);
    let ok = true;
    try { execFileSync("node", ["src/check-networks.mjs", "offline"], { cwd: copy, stdio: "ignore" }); } catch { ok = false; }
    if (!ok) caught++;
    console.log(ok ? "MISSED" : "caught", name);
    fs.rmSync(copy, { recursive: true });
  }
  console.log(`${caught} of ${Object.keys(changes).length} changed copies caught`);
  fs.writeFileSync("data/networks-tamper.json", JSON.stringify({ at: new Date().toISOString().replace(/\.\d+Z$/, "Z"), changed: Object.keys(changes), caught }, null, 1) + "\n");
  process.chdir(cwd);
  process.exit(caught === Object.keys(changes).length ? 0 : 1);
}

for (const run of RUNS) await verify(run, mode !== "offline").catch((e) => check(`${run}: ${e.message.split("\n")[0].slice(0, 120)}`, false));
for (const l of lines) console.log(l.ok ? "ok  " : "FAIL", l.name);
const passed = lines.filter((l) => l.ok).length;
console.log(`${passed} of ${lines.length} checks passed`);
if (mode !== "offline") fs.writeFileSync("data/networks-check.json", JSON.stringify({ at: new Date().toISOString().replace(/\.\d+Z$/, "Z"), passed, of: lines.length, failed: lines.filter((l) => !l.ok).map((l) => l.name) }, null, 1) + "\n");
process.exit(lines.every((l) => l.ok) ? 0 : 1);
