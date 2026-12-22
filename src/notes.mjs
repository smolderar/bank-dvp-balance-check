// What does each sealed message say? Opens all of them with the published view keys and writes down the answer.
import fs from "node:fs";
import * as B from "./bank.mjs";
import { readTx, sealedMessages } from "./chain.mjs";

const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const keys = read("data/view-keys.json");
const { tokens } = read("data/setup.json");
const symbols = Object.fromEntries(Object.values(tokens).map((t) => [BigInt(t.address), t.symbol]));
const say = (m) => {
  const symbol = symbols[BigInt(m.tokenId)] ?? (BigInt(m.tokenId) === BigInt(B.RLS) || BigInt(m.tokenId) === 0n ? "RLS (gas)" : undefined);
  return symbol ? `${Number(BigInt(m.amount) / 10n ** 14n) / 1e4} ${symbol}` : "a public key to pay to";
};
process.on("uncaughtException", (e) => {
  fs.writeFileSync("data/notes.json", JSON.stringify({ stopped: String(e.stack).slice(0, 600) }, null, 1) + "\n");
  process.exit(1);
});
const browser = await B.launch();
const reader = await B.openBank(browser, "reader");
const out = {};
for (let i = 1; i <= 28; i++) {
  const txs = read(`data/rounds/R${String(i).padStart(2, "0")}.json`).private.txs;
  const list = [];
  for (const step of ["split", "offer", "accept"]) list.push(...sealedMessages(await readTx(txs[step].hash), step));
  out[`round ${i}`] = {};
  for (const [who, name] of [["bankA", "Bank A"], ["bankB", "Bank B"], ["outsider", "Bank C"]]) {
    const got = await B.inApp(
      reader,
      async (_, a) => {
        const bytes = (h) => Uint8Array.from(h.slice(2).match(/../g) || [], (x) => parseInt(x, 16));
        return a.list.map((m) => {
          const r = window.enygmaCrypto.decryptNote(bytes(a.key), bytes(m.capsule), bytes(m.encNote));
          return "error" in r ? null : { tokenId: String(r.tokenId), amount: String(r.amount) };
        });
      },
      { key: keys[who].viewKey, list },
    );
    got.forEach((m, j) => m && (out[`round ${i}`][list[j].id] = `${name}: ${say(m)}`));
  }
}
await browser.close();
fs.writeFileSync("data/notes.json", JSON.stringify(out, null, 1) + "\n");
console.log(out["round 28"]);
