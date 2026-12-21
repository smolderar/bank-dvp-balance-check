// Edits copies of the results on purpose. The checker has to catch every edit.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const change = (dir, file, edit) => {
  const p = path.join(dir, file);
  const o = JSON.parse(fs.readFileSync(p, "utf8"));
  edit(o);
  fs.writeFileSync(p, JSON.stringify(o));
};
const flip = (x) => (x === "large" ? "small" : "large");
const EDITS = {
  "nothing changed (must pass)": () => {},
  "one guess flipped": (d) => change(d, "data/guesses.json", (o) => (o["private trades, balance of Bank A"].guesses[9] = flip(o["private trades, balance of Bank A"].guesses[9]))),
  "one score raised": (d) => change(d, "data/reveal.json", (o) => o.scores["public trades, balance of Bank B"].right--),
  "one coin flipped": (d) => change(d, "data/reveal.json", (o) => (o.coins[12].A.coin = flip(o.coins[12].A.coin))),
  "another seed": (d) => change(d, "data/reveal.json", (o) => (o.seed = "00".repeat(32))),
  "one message marked as readable by Bank C": (d) => change(d, "data/rounds/R15.json", (o) => (o.private.messages[4].opensFor.outsider = true)),
  "Bank B reads another amount": (d) => change(d, "data/rounds/R20.json", (o) => (o.private.bankBReads[0].amount = 11)),
  "one word added to the plan": (d) => fs.appendFileSync(path.join(d, "PLAN.md"), "really\n"),
};
const out = {};
let bad = 0;
for (const [name, edit] of Object.entries(EDITS)) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tamper-"));
  for (const f of ["PLAN.md", "package.json", "src", "data", "contracts"]) fs.cpSync(f, path.join(dir, f), { recursive: true });
  fs.symlinkSync(path.resolve("node_modules"), path.join(dir, "node_modules"));
  edit(dir);
  const r = spawnSync(process.execPath, ["src/check.mjs", "offline"], { cwd: dir, encoding: "utf8", env: { ...process.env, WRITE: "" } });
  const caught = r.status !== 0;
  const ok = name.startsWith("nothing") ? !caught : caught;
  if (!ok) bad++;
  out[name] = { caught, by: r.stdout.split("\n").filter((l) => l.startsWith("FAIL")).map((l) => l.slice(5).trim()) };
  console.log(ok ? "ok  " : "BAD ", name);
}
fs.writeFileSync("data/tamper.json", JSON.stringify(out, null, 1) + "\n");
process.exit(bad ? 1 : 0);
