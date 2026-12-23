// For the screen recording: two accounts of mine trade once by hand in the app, with the seller holding what Bank A held before trade 28.
// This script only hands out the test tokens and asks the faucet for test RLS. The trade itself is made by hand.
import fs from "node:fs";
import * as B from "./bank.mjs";

const setup = JSON.parse(fs.readFileSync("data/setup.json", "utf8"));
const [bond, cash] = [B.asToken(setup.tokens.tBOND), B.asToken(setup.tokens.tCASH)];
const PLAN = [
  { name: "smolderar", role: "seller", token: bond, amount: B.units(4555) / 100n },
  { name: "smolderar2", role: "buyer", token: cash, amount: B.units(6000) },
];

const browser = await B.launch();
const out = { what: "Test tokens for one trade by hand in the app, shown in the video", madeAt: B.iso(), accounts: [] };
try {
  const t = await B.openBank(browser, "treasury");
  const gas = async () => Number((await B.holdings(t, [bond, cash])).balances.RLS / B.E18);
  if ((await gas()) < 1000) {
    await B.faucet(t, "shielded-rls");
    await B.until("test RLS for gas", async () => (await gas()) >= 1000, 300);
  }
  for (const { name, role, token, amount } of PLAN) {
    const address = await B.inApp(t, async ({ c, chainId }, a) => c.usernameOwner(chainId, a.name), { name });
    const faucet = await B.faucet(t, "shielded-rls", address).then(() => "2,500 test RLS", (e) => e.message.slice(0, 160));
    const { hash } = await B.again(() => B.sendPrivately(t, token, address, amount));
    console.log(B.iso(), `@${name}`, B.show(amount), token.symbol, hash, "| faucet:", faucet);
    out.accounts.push({ name: `@${name}`, role, received: `${B.show(amount)} ${token.symbol}`, tx: hash, faucet });
  }
} finally {
  await browser.close();
  fs.writeFileSync("data/by-hand.json", JSON.stringify(out, null, 1) + "\n");
}
