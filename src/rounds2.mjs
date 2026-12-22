// The round runner used from round 8 on (see PLAN-ADDENDUM-2.md). The trade itself is still src/round.mjs, exactly as anchored.
// node src/rounds2.mjs 8-28. Rounds that already have a record are skipped.
import fs from "node:fs";
import { Contract } from "ethers";
import * as B from "./bank.mjs";
import { seed, target } from "./coins.mjs";
import { privateRound, publicRound } from "./round.mjs";

const [from, to] = process.argv[2].split("-").map(Number);
const setup = JSON.parse(fs.readFileSync("data/setup.json", "utf8"));
const tokens = Object.fromEntries(Object.entries(setup.tokens).map(([k, t]) => [k, B.asToken(t)]));
const art = JSON.parse(fs.readFileSync("contracts/PublicDvp.json", "utf8"));
const dvp = new Contract(setup.publicDvp, art.abi, B.provider);
const s = seed();
fs.mkdirSync("data/rounds", { recursive: true });
const file = (i) => `data/rounds/R${String(i).padStart(2, "0")}.json`;
const LOG = "data/rounds/log.json";
const journal = fs.existsSync(LOG) ? JSON.parse(fs.readFileSync(LOG, "utf8")) : [];
const note = (round, what, r = {}) => {
  journal.push({ at: B.iso(), round, what, ...(r?.hash ? { tx: r.hash } : {}) });
  console.log(B.iso(), round, what, r?.hash || "");
  fs.writeFileSync(LOG, B.json(journal) + "\n");
};

// Which key may open which message, as the app's code describes it. Anything else stops the run without printing details.
const EXPECTED = {
  bankA: /^(split\.note\d+|offer\.note[2-9])$/,
  bankB: /^(offer\.note1|offer\.terms|offer\.keys|accept\.note\d+)$/,
};
const asExpected = (m) => m.opensFor.bankA === EXPECTED.bankA.test(m.id) && m.opensFor.bankB === EXPECTED.bankB.test(m.id) && !m.opensFor.outsider;

let browser, banks;
async function open() {
  await browser?.close().catch(() => {});
  browser = await B.launch();
  banks = {};
  for (const id of ["bank-a", "bank-b", "treasury", "outsider"]) banks[id] = await B.openBank(browser, id);
}

const NEED = { "bank-a": 700, "bank-b": 500, treasury: 340 };
const fuel = async (b) => Number((await B.holdings(b)).balances.RLS / B.E18);
async function refuel(round) {
  const low = [];
  for (const [id, need] of Object.entries(NEED)) if ((await fuel(banks[id])) < need) low.push(id);
  if (!low.length) return true;
  const f = B.funder();
  for (const [name, address] of [...Object.values(banks).map((b) => [b.name, b.address]), ["test wallet", f.address]]) {
    try {
      note(round, `${name}: test RLS from the faucet`, await B.faucet(banks.treasury, "rls", address));
    } catch {} // not yet: the faucet gives once in a while per account
  }
  await B.sleep(5000);
  const spare = await B.erc20(B.RLS).balanceOf(f.address);
  if (spare > 100n * B.E18) {
    const poorest = (await Promise.all(low.map(async (id) => [id, await fuel(banks[id])]))).sort((x, y) => x[1] - y[1])[0][0];
    await (await B.erc20(B.RLS, f).transfer(banks[poorest].address, spare)).wait();
  }
  for (const b of Object.values(banks)) await B.again(() => B.shieldRls(b));
  await B.sleep(5000);
  for (const id of low) {
    if ((await fuel(banks[id])) >= NEED[id]) continue;
    const others = [];
    for (const g of ["outsider", "treasury", "bank-b", "bank-a"]) if (g !== id) others.push([g, (await fuel(banks[g])) - (NEED[g] ?? 0) - 200]);
    const [g, extra] = others.sort((x, y) => y[1] - x[1])[0];
    if (extra < 700) return false;
    await B.sendPrivately(banks[g], { symbol: "RLS" }, banks[id].address, B.units(Math.min(1500, Math.floor(extra))));
    note(round, `${g}: sent gas money to ${id}`);
    await B.until("gas money", async () => (await fuel(banks[id])) >= NEED[id]);
  }
  return true;
}

// Sets one hidden balance with one private move, then joins the pieces into one note by paying itself.
async function setBalance(round, bank, token, target, need, always) {
  const all = Object.values(tokens);
  const view = async () => (await B.holdings(bank, all)).notes.filter((n) => n.token === token.symbol && !n.locked);
  const sum = (notes) => notes.reduce((t, n) => t + n.amount, 0n);
  const now = sum(await view());
  if (now !== target) {
    const [from, to, amount] = target > now ? [banks.treasury, bank, target - now] : [bank, banks.treasury, now - target];
    note(round, `${bank.name} balance set`, await B.sendPrivately(from, token, to.address, amount));
    await B.until(`${bank.name} balance`, async () => sum(await view()) === target);
  }
  if (always || !(await view()).some((n) => n.amount >= need)) {
    note(round, `${bank.name} notes joined`, await B.sendPrivately(bank, token, bank.address, target));
    await B.until(`${bank.name} notes joined`, async () => (await view()).some((n) => n.amount === target));
  }
}

// Takes back anything a failed round left open, so the next attempt starts clean.
async function clean(round) {
  for (const o of await B.offers(banks["bank-a"], Object.values(tokens)))
    if (o.mine && (o.status === "open" || o.status === "expired")) note(round, "took back an unfinished offer", await B.reclaim(banks["bank-a"], o, tokens.tBOND));
}

let stop;
try {
  await open();
  for (const b of Object.values(banks)) {
    const tx = await B.publicGas(b);
    if (tx) note(0, `${b.name}: test USDr for public steps`, tx);
  }
  for (let i = from; i <= to && !stop; i++) {
    if (fs.existsSync(file(i))) continue;
    for (let waits = 0; !(await refuel(i)); waits++) {
      if (waits === 0) note(i, "waiting for the faucet: test RLS is low");
      if (waits === 24) throw new Error("no test RLS after four hours");
      await B.sleep(600000);
      await open();
    }
    for (let attempt = 1; ; attempt++) {
      try {
        const startedAt = B.iso();
        const log = (what, r) => note(i, what, r);
        await setBalance(i, banks["bank-a"], tokens.tBOND, target(s, i, "A"), B.units(10), true);
        await setBalance(i, banks["bank-b"], tokens.tCASH, target(s, i, "B"), B.units(1000), false);
        const p = await privateRound({ banks, tokens, targetA: target(s, i, "A"), targetB: target(s, i, "B"), log });
        if (!p.view.messages.every(asExpected)) {
          note(i, "stopped for review");
          stop = true;
          break;
        }
        const pub = await publicRound({ banks, tokens, dvp, targetA: target(s, i, "A-public"), targetB: target(s, i, "B-public"), log });
        const balancesMatchThePlan = Math.abs(p.secret.bankABonds.before - 10 - p.secret.bankABonds.after) < 1e-6 && Math.abs(p.secret.bankBCash.before - 1000 - p.secret.bankBCash.after) < 1e-6;
        fs.writeFileSync(file(i), B.json({ round: i, startedAt, finishedAt: B.iso(), attempt, balancesMatchThePlan, private: p.view, public: pub.view }) + "\n");
        break;
      } catch (e) {
        note(i, `attempt ${attempt} failed: ${e.message.slice(0, 200)}`);
        if (attempt === 3) throw e;
        await open();
        await clean(i);
      }
    }
  }
} catch (e) {
  note("-", `stopped: ${e.message.slice(0, 300)}`);
  stop = true;
}
await browser?.close();
process.exit(stop ? 1 : 0);
