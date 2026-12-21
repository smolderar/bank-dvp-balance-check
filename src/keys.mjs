// Publishes the read-only view keys of the three throwaway test banks, after the reveal.
// A view key can read this account's shielded messages. It can't spend anything.
import fs from "node:fs";
import * as B from "./bank.mjs";
import { viewKey } from "./more.mjs";

if (!JSON.parse(fs.readFileSync("data/reveal.json", "utf8")).seed) throw new Error("only after the reveal");
const browser = await B.launch();
const out = { note: "Throwaway test accounts on the Rayls testnet. Read-only keys, published on purpose so anyone can open the same messages." };
for (const [id, name] of [["bank-a", "bankA"], ["bank-b", "bankB"], ["outsider", "outsider"]]) {
  const b = await B.openBank(browser, id);
  out[name] = { address: b.address, ...(await viewKey(b)) };
}
fs.writeFileSync("data/view-keys.json", B.json(out) + "\n");
await browser.close();
