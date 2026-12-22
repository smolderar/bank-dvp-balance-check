// What happens when a trade does not go to plan, and does the public record change with the size or the asset?
import fs from "node:fs";
import { Contract } from "ethers";
import * as B from "./bank.mjs";
import { DVP, readTx } from "./chain.mjs";
import { fuelUp } from "./fuel.mjs";
import { edit } from "./more.mjs";

const setup = JSON.parse(fs.readFileSync("data/setup.json", "utf8"));
const [bond, cash] = [B.asToken(setup.tokens.tBOND), B.asToken(setup.tokens.tCASH)];
const both = [bond, cash];
const FILE = "data/stress.json";
const out = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : {};
const save = () => fs.writeFileSync(FILE, B.json(out) + "\n");
const swaps = new Contract(DVP, ["function offerOf(uint256) view returns (tuple(uint256 deadline,uint256 treeNumber,uint256 nullifier,uint256 changeA,uint256 commitA,uint256 revertCommitA,bytes32 takeBackHash))"], B.provider);
const now = () => BigInt(Math.floor(Date.now() / 1000));
const held = async (b, t) => (await B.holdings(b, both)).balances[t.symbol] ?? 0n;
const num = (v) => Number(v / 10n ** 14n) / 1e4;
const refused = async (run) => {
  try {
    const r = await run();
    return { refused: false, tx: r.hash };
  } catch (e) {
    return { refused: true, answer: e.message.replace(/^[\w-]+: /, "").slice(0, 160) };
  }
};
const record = async (hash) => {
  const t = await readTx(hash);
  return { hash, block: t.block, ...t.record };
};

let browser;
let failed;
const open = async () => {
  await browser?.close().catch(() => {});
  browser = await B.launch();
  const banks = {};
  for (const id of ["bank-a", "bank-b", "treasury", "outsider"]) banks[id] = await B.openBank(browser, id);
  return banks;
};
try {
  let banks = await open();
  let { "bank-a": a, "bank-b": b, treasury: t, outsider: c } = banks;
  const ready = async () => {
    banks = await fuelUp(banks, { "bank-a": 1000, "bank-b": 700, treasury: 350 }, open);
    ({ "bank-a": a, "bank-b": b, treasury: t, outsider: c } = banks);
  };
  await ready();
  // A swap spends one shielded note, so a top-up always arrives as one note that covers the whole amount.
  const topUp = async (bank, token, need) => {
    const single = async () => (await B.holdings(bank, both)).notes.some((n) => n.token === token.symbol && !n.locked && n.amount >= need);
    if (await single()) return;
    await B.again(() => B.sendPrivately(t, token, bank.address, need + B.units(1)));
    await B.until("top-up", single);
  };
  const make = async (from, to, give, giveAmount, get, getAmount, seconds = 86400) => {
    const r = await B.offer(from, { to: to.address, give, giveAmount, get, getAmount, deadline: now() + BigInt(seconds) });
    const seen = await B.until("the offer", async () => (await B.offers(to, both)).find((o) => !o.mine && o.hash === r.hash));
    const mine = (await B.offers(from, both)).find((o) => o.mine && o.commitB === seen.commitB);
    return { r, seen, mine };
  };
  await topUp(a, bond, B.units(60));
  await topUp(b, cash, B.units(2500));

  if (!out.takeBack) {
    const before = await held(a, bond);
    const x = await make(a, b, bond, B.units(10), cash, B.units(1000));
    const stored = await swaps.offerOf(x.seen.commitB);
    const openForOutsider = (await B.offers(c, both)).some((o) => o.commitB === x.seen.commitB);
    const back = await B.reclaim(a, x.mine, bond);
    await B.until("the bonds back", async () => (await held(a, bond)) === before);
    out.takeBack = {
      what: "Bank A takes the offer back before Bank B accepts",
      offer: x.r.hash,
      contractStores: Object.fromEntries(["deadline", "treeNumber", "nullifier", "changeA", "commitA", "revertCommitA", "takeBackHash"].map((k) => [k, String(stored[k])])),
      offerVisibleToOutsider: openForOutsider,
      takeBack: await record(back.hash),
      bankAHasEverythingBack: (await held(a, bond)) === before,
      bankBTriesAnyway: await refused(() => B.accept(b, x.seen, cash, bond)),
    };
    save();
  }
  if (!out.deadline) {
    await ready();
    const [bondsBefore, cashBefore] = [await held(a, bond), await held(b, cash)];
    const x = await make(a, b, bond, B.units(10), cash, B.units(1000), 420);
    await B.sleep(Number(x.seen.deadline - now() + 20n) * 1000);
    const late = await refused(() => B.accept(b, x.seen, cash, bond));
    const lateAnyway = await refused(() =>
      B.inApp(b, async ({ c, who, cap, chainId }, p) => (c.tokens(chainId, [p.cash, p.bond]), c.execute(c.prepareAccept, who, { offer: p.o, give: p.cash, get: p.bond, now: p.o.deadline - 1n }, cap)), { o: x.seen, cash, bond }),
    );
    const back = await B.reclaim(a, x.mine, bond);
    await B.until("the bonds back", async () => (await held(a, bond)) === bondsBefore);
    out.deadline = {
      what: "Nobody accepts before the deadline",
      offer: x.r.hash,
      deadline: Number(x.seen.deadline),
      bankBAcceptsLate: late,
      bankBSkipsTheAppsCheck: lateAnyway,
      reclaim: await record(back.hash),
      bankAHasEverythingBack: (await held(a, bond)) === bondsBefore,
      bankBPaidNothing: (await held(b, cash)) === cashBefore,
    };
    save();
  }
  // In the first try Bank B's cash sat in pieces after it had paid, so its second acceptance was refused for that reason and proved nothing. Kept as editFirstTry.
  if (/NoNoteLargeEnough/.test(out.edit?.acceptsTheSameOfferTwice.answer ?? "")) {
    out.editFirstTry = out.edit;
    delete out.edit;
  }
  if (!out.edit) {
    await ready();
    await topUp(a, bond, B.units(20));
    await topUp(b, cash, B.units(2500));
    const price = (await held(b, cash)) + B.units(1000);
    const x = await make(a, b, bond, B.units(10), cash, price);
    const tooDear = await refused(() => B.accept(b, x.seen, cash, bond));
    const statusForA = (await B.offers(a, both)).find((o) => o.mine && o.commitB === x.seen.commitB)?.status;
    const e = await edit(a, x.mine, { to: b.address, give: bond, giveAmount: B.units(10), get: cash, getAmount: B.units(900), deadline: now() + 86400n });
    const again = await B.until("the edited offer", async () => (await B.offers(b, both)).find((o) => !o.mine && o.hash === e.hash));
    await topUp(b, cash, price); // enough in one note for every try below
    const oldTerms = await refused(() => B.accept(b, x.seen, cash, bond));
    const bonds = await held(b, bond);
    const cashHeld = await held(b, cash);
    const s = await B.accept(b, again, cash, bond);
    await B.until("settlement", async () => (await held(b, bond)) === bonds + B.units(10));
    const paid = num(cashHeld - (await held(b, cash)));
    await topUp(b, cash, B.units(1000));
    out.edit = {
      what: "Bank B can't afford the price, Bank A lowers it, Bank B tries the old terms, accepts the new ones, then tries to accept again",
      offer: x.r.hash,
      bankBTriesToAccept: tooDear,
      offerStatusAtBankAAfterThat: statusForA,
      edit: await record(e.hash),
      accept: await record(s.hash),
      paid,
      acceptsTheSameOfferTwice: await refused(() => B.accept(b, again, cash, bond)),
      acceptsTheOldTerms: oldTerms,
    };
    save();
  }
  out.sizes ??= [];
  const SIZES = [
    { name: "1 tBOND for 100 tCASH", from: "bank-a", to: "bank-b", give: bond, giveAmount: 1, get: cash, getAmount: 100 },
    { name: "4,000 tBOND for 400,000 tCASH", from: "bank-a", to: "bank-b", give: bond, giveAmount: 4000, get: cash, getAmount: 400000 },
    { name: "1,000 tCASH for 10 tBOND (Bank A pays cash)", from: "bank-a", to: "bank-b", give: cash, giveAmount: 1000, get: bond, getAmount: 10 },
  ];
  for (const size of SIZES) {
    if (out.sizes.some((x) => x.name === size.name)) continue;
    await ready();
    const z = { ...size, from: banks[size.from], to: banks[size.to] };
    await topUp(z.from, z.give, B.units(z.giveAmount + 7));
    await topUp(z.to, z.get, B.units(z.getAmount + 7));
    const x = await make(z.from, z.to, z.give, B.units(z.giveAmount), z.get, B.units(z.getAmount));
    const got = await held(z.to, z.give);
    const s = await B.accept(z.to, x.seen, z.get, z.give);
    await B.until("settlement", async () => (await held(z.to, z.give)) === got + B.units(z.giveAmount));
    out.sizes.push({ name: z.name, offer: await record(x.r.hash), accept: await record(s.hash) });
    save();
  }
} catch (e) {
  failed = e;
  out.stopped = { at: B.iso(), why: e.message.slice(0, 300), steps: e.steps };
  console.error(e);
}
if (!failed) delete out.stopped;
save();
await browser?.close();
process.exit(failed ? 1 : 0);
