// One-time setup: four test accounts, two test tokens, shielded test money.
import fs from "node:fs";
import * as B from "./bank.mjs";

const FILE = "data/setup.json";
fs.mkdirSync("data", { recursive: true });
const state = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : { chainId: B.CHAIN_ID, accounts: {}, tokens: {}, steps: [] };
const save = () => fs.writeFileSync(FILE, B.json(state) + "\n");
const step = (what, r = {}) => {
  state.steps.push({ at: B.iso(), what, ...(r.hash ? { tx: r.hash } : {}) });
  console.log(B.iso(), what, r.hash || "");
  save();
};

const NAMES = { "bank-a": "testbank_a", "bank-b": "testbank_b", treasury: "testbank_vault", outsider: "testbank_c" };
const browser = await B.launch();
const banks = {};
let failed;
try {
  for (const [id, username] of Object.entries(NAMES)) {
    const b = (banks[id] = await B.openBank(browser, id));
    state.accounts[id] ??= { username, address: b.address };
    if (!(await B.isRegistered(b))) {
      const status = await B.faucetStatus(b);
      if (status.kinds.rls.available && !status.kinds.rls.nextAt) {
        await B.faucet(b, "rls");
        step(`${id}: public test RLS from the faucet`);
        await B.sleep(4000);
      }
      const r = await B.register(b, username);
      step(`${id}: registered as @${username}`, r);
      await B.until("registration", () => B.isRegistered(b));
    }
    const s = await B.faucetStatus(b);
    const now = BigInt(Math.floor(Date.now() / 1000));
    const k = s.kinds["shielded-rls"];
    if (k?.offered && k.available && (k.nextAt === undefined || k.nextAt <= now)) {
      const r = await B.faucet(b, "shielded-rls");
      step(`${id}: shielded test RLS from the faucet`, r || {});
    }
  }
  const t = banks.treasury;
  await B.until("shielded RLS", async () => (await B.holdings(t)).balances.RLS > 0n);
  for (const [symbol, name, supply] of [["tBOND", "Test Bond", 1000000], ["tCASH", "Test Cash", 1000000000]]) {
    if (state.tokens[symbol]) continue;
    const r = await B.createToken(t, { name, symbol, decimals: 18, supply: B.units(supply) });
    state.tokens[symbol] = { ...r.token, creationTx: r.hash };
    step(`treasury: created ${symbol}`, r);
  }
  for (const [symbol, amount] of [["tBOND", 500000], ["tCASH", 500000000]]) {
    if (state.tokens[symbol].shieldTx) continue;
    const r = await B.shield(t, state.tokens[symbol], B.units(amount));
    state.tokens[symbol].shieldTx = r.hash;
    step(`treasury: shielded ${amount} ${symbol}`, r);
  }
  for (const [id, b] of Object.entries(banks)) {
    const h = await B.holdings(b, Object.values(state.tokens));
    state.accounts[id].shielded = Object.fromEntries(Object.entries(h.balances).map(([k, v]) => [k, B.show(v)]));
  }
} catch (e) {
  failed = e;
  state.steps.push({ at: B.iso(), what: `stopped: ${e.message}`, progress: e.steps });
  console.error(e);
}
save();
await browser.close();
process.exit(failed ? 1 : 0);
