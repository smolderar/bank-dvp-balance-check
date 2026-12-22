// Re-derives the results of the local Private Network runs from the saved files. No network needed.
//   node src/check-local.mjs
import fs from "node:fs";

const results = [];
const check = (what, ok, detail) => {
  results.push({ what, ok: !!ok, ...(detail === undefined ? {} : { detail }) });
  console.log(ok ? "ok  " : "FAIL", what, detail ?? "");
};
const VISIBLE = ["bonds Bank A issued", "cash Bank B issued", "bonds Bank A put on deposit"];
const HIDDEN = ["bonds traded", "bonds left on deposit", "cash Bank B put on deposit", "cash paid", "cash left on deposit"];
const E18 = 10n ** 18n;
let blocks = 0;
let bytes = 0;
for (const dir of ["run-1", "run-2", "run-3", "operator-view"]) {
  const hub = JSON.parse(fs.readFileSync(`local/${dir}/hub.json`, "utf8"));
  const after = Object.fromEntries(fs.readFileSync(`local/${dir}/balances.txt`, "utf8").trim().split("\n").map((l) => l.split(": ")));
  const n = Object.fromEntries(Object.entries(hub.looked).map(([k, v]) => [k, BigInt(v)]));
  const has = (k) => Object.keys(hub.found[k]).length > 0;
  blocks += hub.blocks;
  bytes += hub.bytesSearched;
  check(`${dir}: what each bank issued and Bank A's bond deposit are on the Hub`, VISIBLE.every(has));
  check(`${dir}: the traded amounts, Bank B's deposit and what is left are not`, HIDDEN.every((k) => !has(k)));
  check(
    `${dir}: both banks end with what the trade says`,
    BigInt(after["Bank B bonds"]) === n["bonds traded"] &&
      BigInt(after["Bank A bonds"]) === n["bonds Bank A issued"] - n["bonds traded"] &&
      BigInt(Number(after["Bank A cash"])) === n["cash paid"] / E18 &&
      BigInt(Number(after["Bank B cash"])) === (n["cash Bank B issued"] - n["cash Bank B put on deposit"]) / E18,
    `${after["Bank B bonds"]} bonds against ${Number(after["Bank A cash"])} cash`,
  );
}
const audit = JSON.parse(fs.readFileSync("local/operator-view/audit-details.json", "utf8"));
const legs = audit.find((x) => x.asked === "the swap").answer;
check(
  "the operator's audit service reads both legs of the trade",
  legs.length === 2 && legs.some((l) => l.tokenSymbol === "TBOND" && l.amount === "10357019211") && legs.some((l) => l.tokenSymbol === "TCASH" && BigInt(l.amount) === 1223n * E18) && legs.every((l) => l.status === "completed"),
);
check("the operator also reads Bank B's cash deposit", audit.some((x) => x.answer.protocol === "DVP_DEPOSIT" && BigInt(x.answer.amount) === 7331n * E18));
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed} of ${results.length} checks passed; ${blocks} Hub blocks, ${(bytes / 1e6).toFixed(1)} MB searched in 4 networks`);
process.exit(failed ? 1 : 0);
