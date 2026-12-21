// One round: set both hidden balances, trade privately, look at the trade with every key, then do the same trade in public.
import * as B from "./bank.mjs";
import { DVP, readTx, sealedMessages } from "./chain.mjs";

export const TRADE = { bonds: B.units(10), cash: B.units(1000) };
const num = (v) => Number(v / 10n ** 14n) / 1e4;
const total = async (b, tokens, symbol) => (await B.holdings(b, tokens)).balances[symbol] ?? 0n;

// One private move per bank per round, whatever the coin says. It happens before the offer and is not part of the trade.
async function setBalance(bank, treasury, token, tokens, target, log) {
  const now = await total(bank, tokens, token.symbol);
  const [from, to, amount] = target > now ? [treasury, bank, target - now] : [bank, treasury, now - target];
  if (amount === 0n) return;
  const r = await B.sendPrivately(from, token, to.address, amount);
  log(`${bank.name} balance set`, r);
  await B.until(`${bank.name} ${token.symbol} balance`, async () => (await total(bank, tokens, token.symbol)) === target);
}

export async function privateRound({ banks, tokens, targetA, targetB, log, trade = TRADE }) {
  const { "bank-a": a, "bank-b": b, treasury, outsider } = banks;
  const [bond, cash] = [tokens.tBOND, tokens.tCASH];
  const all = [bond, cash];
  await setBalance(a, treasury, bond, all, targetA, log);
  await setBalance(b, treasury, cash, all, targetB, log);

  const deadline = BigInt(Math.floor(Date.now() / 1000) + 86400);
  const offered = await B.offer(a, { to: b.address, give: bond, giveAmount: trade.bonds, get: cash, getAmount: trade.cash, deadline });
  log("offered", offered);
  // The note under offer was made by the split, so its own transaction is the split.
  const offeredNote = await B.until("the note under offer", async () => (await B.holdings(a, all)).notes.find((n) => n.locked && n.token === "tBOND" && n.amount === trade.bonds));
  const seenByB = await B.until("the offer at Bank B", async () => (await B.offers(b, all)).find((o) => !o.mine && o.hash === offered.hash));
  const seenByC = (await B.offers(outsider, all)).some((o) => o.hash === offered.hash);
  const bondsBefore = await total(b, all, "tBOND");
  const accepted = await B.accept(b, seenByB, cash, bond);
  log("accepted", accepted);
  await B.until("settlement", async () => (await total(b, all, "tBOND")) === bondsBefore + trade.bonds);

  const txs = { offer: await readTx(offered.hash), accept: await readTx(accepted.hash) };
  const splitHash = offered.split ? offeredNote.hash : undefined;
  if (splitHash) txs.split = await readTx(splitHash);
  const messages = ["split", "offer", "accept"].flatMap((k) => (txs[k] ? sealedMessages(txs[k], k) : []));
  const [byA, byB, byC] = [await B.openSealed(a, messages), await B.openSealed(b, messages), await B.openSealed(outsider, messages)];
  const after = { a: await total(a, all, "tBOND"), b: await total(b, all, "tCASH") };
  const names = [a, b, outsider, treasury].map((x) => x.address.slice(2).toLowerCase());

  return {
    view: {
      txs: Object.fromEntries(Object.entries(txs).map(([k, t]) => [k, { hash: t.hash, block: t.block, time: t.time, from: t.from, ...t.record }])),
      // Do any of the four test addresses appear anywhere in the public data of the trade?
      addressInPublicData: Object.values(txs).some((t) => t.logs.some((l) => names.some((n) => JSON.stringify(l.args?.map(String) ?? []).toLowerCase().includes(n))) || names.includes(t.from.slice(2).toLowerCase())),
      settleSeconds: txs.accept.time - txs.offer.time,
      offerVisibleToOutsider: seenByC,
      messages: messages.map((m, i) => ({ id: m.id, opensFor: { bankA: !!byA[i], bankB: !!byB[i], outsider: !!byC[i] } })),
      // Bank B's own change after accepting is left out here: it belongs to the hidden side until the reveal.
      bankBReads: messages.flatMap((m, i) => (byB[i] && m.id.startsWith("offer.") ? [{ id: m.id, ...describe(byB[i], tokens) }] : [])),
      bankBSeesOffer: { from: seenByB.from, give: num(seenByB.give.amount), get: num(seenByB.get.amount), deadline: Number(seenByB.deadline) },
    },
    secret: {
      bankABonds: { before: num(targetA), after: num(after.a) },
      bankBCash: { before: num(targetB), after: num(after.b) },
      bankAReads: messages.flatMap((m, i) => (byA[i] ? [{ id: m.id, ...describe(byA[i], tokens) }] : [])),
    },
  };
}

const describe = (m, tokens) => {
  const id = BigInt(m.first);
  const t = Object.values(tokens).find((x) => BigInt(x.address) === id);
  const token = t?.symbol ?? (id === BigInt(B.RLS) || id === 0n ? "RLS" : undefined);
  return token ? { token, amount: num(m.second) } : { payTo: "a public spend key" };
};

// The baseline: the same two hidden targets, but with ordinary public ERC-20 balances.
export async function publicRound({ banks, tokens, dvp, targetA, targetB, log, trade = TRADE }) {
  const { "bank-a": a, "bank-b": b, treasury } = banks;
  const erc = { tBOND: B.erc20(tokens.tBOND.address), tCASH: B.erc20(tokens.tCASH.address) };
  const done = async (p) => (await (await p).wait()).hash;
  for (const [bank, symbol, target] of [[a, "tBOND", targetA], [b, "tCASH", targetB]]) {
    const now = await erc[symbol].balanceOf(bank.address);
    if (target > now) await done(erc[symbol].connect(treasury.wallet).transfer(bank.address, target - now));
    if (target < now) await done(erc[symbol].connect(bank.wallet).transfer(treasury.address, now - target));
  }
  const deadline = Math.floor(Date.now() / 1000) + 86400;
  const offerTx = await done(dvp.connect(a.wallet).offer(b.address, tokens.tBOND.address, trade.bonds, tokens.tCASH.address, trade.cash, deadline));
  const receipt = await B.provider.getTransactionReceipt(offerTx);
  const id = dvp.interface.parseLog(receipt.logs[0]).args.id;
  const acceptTx = await done(dvp.connect(b.wallet).accept(id));
  const [o, s] = [await readTx(offerTx), await readTx(acceptTx)];
  log("public trade settled", { hash: acceptTx });
  return {
    view: {
      txs: { offer: { hash: o.hash, block: o.block, time: o.time, from: o.from, ...o.record }, accept: { hash: s.hash, block: s.block, time: s.time, from: s.from, ...s.record } },
      settleSeconds: s.time - o.time,
      // Anyone can read these two lines from the token contracts.
      bankABonds: num(await erc.tBOND.balanceOf(a.address)),
      bankBCash: num(await erc.tCASH.balanceOf(b.address)),
    },
  };
}

export { DVP };
