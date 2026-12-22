// Can Bank B work out Bank A's hidden balance by trying every amount?
// A hidden balance sits on the chain as a commitment: Poseidon(owner's public spend key, salt, amount, token id).
// Bank B knows the first and the last, and can list every amount. This script lets it try, with every salt it was ever given.
//   node src/match.mjs 28
import fs from "node:fs";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { poseidon4 } from "poseidon-lite/poseidon4.js";

const CENT = 10n ** 16n;
const TOP = 600000; // 6,000.00 in cents

if (!isMainThread) {
  const { key, salt, token, from, to, targets, stopAtFirst } = workerData;
  const want = new Set(targets);
  const hits = [];
  let tried = 0;
  for (let cents = from; cents <= to; cents++) {
    tried++;
    const c = poseidon4([key, salt, BigInt(cents) * CENT, token]).toString();
    if (want.has(c)) {
      hits.push({ amount: cents / 100, commitment: c });
      if (stopAtFirst) break;
    }
  }
  parentPort.postMessage({ hits, tried });
} else {
  const os = await import("node:os");
  const B = await import("./bank.mjs");
  const { readTx, sealedMessages } = await import("./chain.mjs");
  const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
  if (!read("data/reveal.json").seed) throw new Error("only after the reveal");
  const round = Number(process.argv[2] || 28);
  const record = read(`data/rounds/R${String(round).padStart(2, "0")}.json`);
  const setup = read("data/setup.json");
  const [bond, cash] = [BigInt(setup.tokens.tBOND.address), BigInt(setup.tokens.tCASH.address)];
  const cores = os.cpus().length;

  const search = async (job) => {
    const size = Math.ceil((TOP + 1) / cores);
    const parts = await Promise.all(
      Array.from({ length: cores }, (_, i) => new Promise((ok, no) => {
        const w = new Worker(new URL(import.meta.url), { workerData: { ...job, from: i * size, to: Math.min(TOP, (i + 1) * size - 1) } });
        w.once("message", ok);
        w.once("error", no);
      })),
    );
    return { tried: parts.reduce((n, p) => n + p.tried, 0), hits: parts.flatMap((p) => p.hits) };
  };

  const txs = {};
  for (const name of ["split", "offer", "accept"]) if (record.private.txs[name]) txs[name] = await readTx(record.private.txs[name].hash);
  const messages = Object.entries(txs).flatMap(([name, t]) => sealedMessages(t, name));
  const onChain = {}; // every commitment the trade put on the chain
  for (const [name, t] of Object.entries(txs))
    for (const l of t.logs) {
      if (l.name === "EncryptedNote" || l.name === "Commitment") onChain[l.args.commitment.toString()] ??= `${name}, ${l.name}`;
      if (l.name === "Offered") for (const k of ["commitA", "commitB"]) onChain[l.args[k].toString()] = `offer, ${k}`;
    }
  const targets = Object.keys(onChain);

  const browser = await B.launch();
  const [a, b] = [await B.openBank(browser, "bank-a"), await B.openBank(browser, "bank-b")];
  const full = (bank) => B.inApp(bank, async ({ c }, p) => {
    const bytes = (h) => Uint8Array.from(h.slice(2).match(/../g) || [], (x) => parseInt(x, 16));
    return (await c.keyring.openSealed(p.messages.map((m) => ({ capsule: bytes(m.capsule), encNote: bytes(m.encNote) })))).map((m) => (m ? { salt: BigInt(m.salt), first: BigInt(m.first), second: BigInt(m.second) } : null));
  }, { messages });
  const spendKey = (bank, address) => B.inApp(bank, async ({ c, chainId }, p) => ({ key: BigInt((await c.recipientKeys(chainId, p.address)).pkSpend) }), { address });
  const [openA, openB] = [await full(a), await full(b)];
  const keyA = (await spendKey(b, a.address)).key; // what Bank B can look up about Bank A
  const keyB = (await spendKey(b, b.address)).key;
  await browser.close();

  const at = (id) => messages.findIndex((m) => m.id === id);
  const out = { round, at: B.iso(), formula: "Poseidon(owner's public spend key, salt, amount, token id)", amountsTried: "0.00 to 6,000.00 in steps of 0.01", commitmentsInTheTrade: targets.length };

  // First: is the formula right? Bank B rebuilds the commitment of the bonds it was given.
  const mine = openB[at("offer.note1")];
  out.formulaRebuildsBankBsOwnNote = poseidon4([keyB, mine.salt, mine.second, mine.first]).toString() === messages[at("offer.note1")].commitment;

  // Bank B's try: Bank A's key, both tokens where it makes sense, every salt Bank B was ever given in this trade.
  const keys = openB[at("offer.keys")];
  const salts = [...messages.flatMap((m, i) => (openB[i] ? [[`salt of ${m.id}`, openB[i].salt]] : [])), ["the salt Bank A gave for its incoming cash", keys.second], ["no salt (0)", 0n]];
  out.bankBTries = [];
  for (const [name, salt] of salts) {
    const r = await search({ key: keyA, salt, token: bond, targets });
    out.bankBTries.push({ salt: name, token: "tBOND", tried: r.tried, found: r.hits.map((h) => ({ amount: h.amount, where: onChain[h.commitment] })) });
  }
  // A search has to be able to find something. The cash Bank B just paid is the one note of Bank A's it was given a salt for.
  const paid = await search({ key: keyA, salt: keys.second, token: cash, targets });
  out.control = { what: "the same search for the cash Bank B itself paid", salt: "the salt Bank A gave for its incoming cash", token: "tCASH", tried: paid.tried, found: paid.hits.map((h) => ({ amount: h.amount, where: onChain[h.commitment] })) };

  // And with the one number only Bank A holds, the same search finds Bank A's balance at once.
  const left = read("data/reveal.json").coins[round].A.balance - 10;
  const index = openA.findIndex((m, i) => m && messages[i].commitment && m.first === bond && Number(m.second / CENT) / 100 === left);
  if (index >= 0) {
    const r = await search({ key: keyA, salt: openA[index].salt, token: bond, targets, stopAtFirst: true });
    out.withBankAsOwnSalt = { message: messages[index].id, balanceLeft: left, found: r.hits.map((h) => ({ amount: h.amount, where: onChain[h.commitment] })) };
  }
  out.triedInAll = out.bankBTries.reduce((n, t) => n + t.tried, 0);
  out.balanceFoundByBankB = out.bankBTries.some((t) => t.found.length > 0);

  // The public side of the private trades: no ordinary transfer of either token in any of them.
  let read84 = 0;
  const moved = [];
  for (let i = 1; i <= 28; i++) {
    const r = read(`data/rounds/R${String(i).padStart(2, "0")}.json`);
    for (const [name, t] of Object.entries(r.private.txs)) {
      read84++;
      const tx = await readTx(t.hash);
      for (const l of tx.logs) if (l.name === "Transfer" && [bond, cash].includes(BigInt(l.address))) moved.push(`R${i} ${name}`);
    }
  }
  out.publicTransfers = { privateTradeTransactionsRead: read84, publicTransfersOfEitherToken: moved.length, where: moved };
  fs.writeFileSync("data/match.json", B.json(out) + "\n");
  console.log(B.json(out));
  process.exit(out.formulaRebuildsBankBsOwnNote ? 0 : 1);
}
