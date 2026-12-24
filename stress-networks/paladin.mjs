// Tries to make a local Paladin network give away a bank's balance: ten situations, three times each.
//   node stress-networks/paladin.mjs [situations] [repeats]
// Node 1 issues both tokens and is the notary of the bonds (Noto). Node 2 is Bank A, node 3 is Bank B. The cash is a Zeto token.
import fs from "node:fs";
import { createRequire } from "node:module";
import { ethers } from "ethers";
import { BONDS, CASH, balance, left, parts, record, refused, wait } from "./common.mjs";
const require = createRequire(new URL("../networks/paladin/run.mjs", import.meta.url));
const { default: PaladinClient, NotoFactory, ZetoFactory, TransactionType } = require("@lfdecentralizedtrust/paladin-sdk");

const only = process.argv[2] && process.argv[2].split(","), REPEATS = Number(process.argv[3] ?? 3);
const ABIS = new URL("../networks/paladin/abis", import.meta.url);
const abi = (n) => JSON.parse(fs.readFileSync(new URL(`./abis/${fs.readdirSync(ABIS, { recursive: true }).find((f) => f.endsWith(`/${n}.json`) || f === `${n}.json`)}`, new URL("../networks/paladin/", import.meta.url)), "utf8"));
const atomJson = abi("Atom"), factoryJson = abi("AtomFactory");
const URLS = { issuer: "http://127.0.0.1:31548", bankA: "http://127.0.0.1:31648", bankB: "http://127.0.0.1:31748" }, NODES = Object.keys(URLS);
const besu = new ethers.JsonRpcProvider("http://127.0.0.1:31545");
const c = Object.fromEntries(NODES.map((n) => [n, new PaladinClient({ url: URLS[n] })]));
const raw = async (node, method, ...params) => { const r = await (await fetch(URLS[node], { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json(); if (r.error) throw new Error(`${method}: ${r.error.message}`); return r.result; };
process.on("uncaughtException", (e) => { console.error("ERROR", e.message); process.exit(1); });
for (const n of NODES) for (let i = 0; ; i++) { // the token domains load a little after the nodes start
  const d = await raw(n, "domain_listDomains").catch(() => []);
  if (d.includes("noto") && d.includes("zeto")) break;
  if (i > 100) throw new Error("the token domains did not load");
  await wait(5000);
}
const [issuer] = c.issuer.getVerifiers("issuer@node1");
const A = { name: "Bank A", c: c.bankA, v: c.bankA.getVerifiers("banka@node2")[0] }, B = { name: "Bank B", c: c.bankB, v: c.bankB.getVerifiers("bankb@node3")[0] };

// A step sometimes never gets a receipt. That is not a refusal: the situation is then played again from the start.
const silent = (what) => Object.assign(new Error(`${what}: no receipt`), { silent: true });
const ok = async (what, future, ms = 45000) => { const r = await future.waitForReceipt(ms); if (!r) throw silent(what); if (r.success === false) throw new Error(r.failureMessage ?? JSON.stringify(r)); return r; };
const send = async (client, tx) => { const id = await client.ptx.sendTransaction({ type: TransactionType.PUBLIC, ...tx }); const r = await client.pollForReceipt(id, 60000); if (!r) throw silent(tx.function); if (r.success === false) throw new Error(r.failureMessage ?? JSON.stringify(r)); return r; };
const no = async (f) => { let quiet; const r = await refused(async () => { try { await f(); } catch (e) { if (e.silent) quiet = e; throw e; } }); if (quiet) throw quiet; return r; };
const factory = (await send(c.issuer, { abi: factoryJson.abi, bytecode: factoryJson.bytecode, function: "", from: issuer.lookup, data: {} })).contractAddress;

let bonds, cash;
const schemas = {};
async function newTokens() {
  cash = await new ZetoFactory(c.issuer, "zeto").newZeto(issuer, { tokenName: "Zeto_Anon" }).waitForDeploy(60000);
  bonds = await new NotoFactory(c.issuer, "noto").newNoto(issuer, { name: "TBOND", symbol: "TBOND", notary: issuer, notaryMode: "basic" }).waitForDeploy(60000);
  if (!cash || !bonds) throw silent("new tokens");
  for (const n of NODES) { schemas[n] = []; for (const [dom, t] of [["noto", bonds], ["zeto", cash]]) for (const s of await raw(n, "pstate_listSchemas", dom)) schemas[n].push({ dom, address: t.address, id: s.id, name: s.signature }); }
  await wait(1500);
}
const holds = { bonds: async (X) => Number((await bonds.using(X.c).balanceOf(X.v, { account: X.v.lookup })).totalBalance), cash: async (X) => Number((await cash.using(X.c).balanceOf(X.v, { account: X.v.lookup })).totalBalance) };
const until = async (what, X, want) => { let v; for (let i = 0; i < 80; i++) { v = await holds[what](X); if (v === want) return v; await wait(500); } return v; };
const hand = (what, X, amount) => ok(`${what} for ${X.name}`, what === "bonds" ? bonds.mint(issuer, { to: X.v, amount, data: "0x" }) : cash.mint(issuer, { mints: [{ to: X.v, amount, data: "0x" }] }));
async function states(node) {
  const out = [];
  for (const s of schemas[node]) for (const x of await raw(node, "pstate_queryContractStates", s.dom, s.address, s.id, { limit: 1000, sort: [".created"] }, "all")) out.push({ token: s.dom, schema: s.name, id: x.id, created: x.created, data: x.data });
  return out;
}

// One swap that can be stopped at any point.
async function swap(calls) {
  const made = await send(c.issuer, { abi: factoryJson.abi, function: "create", from: issuer.lookup, to: factory, data: { operations: calls.map(([t, callData]) => ({ contractAddress: t.address, callData })) } });
  return (await c.issuer.bidx.decodeTransactionEvents(made.transactionHash, factoryJson.abi, "")).find((e) => e.soliditySignature.startsWith("event AtomDeployed")).data.addr;
}
const run = (X, atom) => send(X.c, { abi: atomJson.abi, function: "execute", from: X.v.lookup, to: atom, data: {} });
async function bondLeg(seller, buyer, amount) {
  const l = await ok("bonds set aside", bonds.using(seller.c).lock(seller.v, { amount, data: "0x" }));
  const lockId = (await seller.c.ptx.getTransactionReceiptFull(l.id)).domainReceipt.lockInfo.lockId;
  const p = await ok("bond leg prepared", bonds.using(seller.c).prepareUnlock(seller.v, { lockId, from: seller.v, recipients: [{ to: buyer.v, amount }], unlockData: "0x", data: "0x" }));
  const info = (await seller.c.ptx.getTransactionReceiptFull(p.id)).domainReceipt.lockInfo;
  return { call: info.unlockCall, back: info.cancelCall, give: (atom) => ok("bond leg handed over", bonds.using(seller.c).delegateLock(seller.v, { lockId, delegate: atom, data: "0x" })) };
}
async function cashLeg(buyer, seller, amount) {
  const l = await ok("cash set aside", cash.using(buyer.c).lock(buyer.v, { amount, delegate: await buyer.v.address() }));
  let state;
  for (let i = 0; i < 60 && !state; i++) { state = (await buyer.c.ptx.getStateReceipt(l.id))?.confirmed?.find((s) => s.data.locked)?.id; if (!state) await wait(500); }
  if (!state) throw silent("cash entry");
  const id = await cash.using(buyer.c).prepareTransferLocked(buyer.v, { lockedInputs: [state], delegate: buyer.v.lookup, transfers: [{ to: seller.v, amount, data: "0x" }] }).id;
  const p = await buyer.c.pollForPreparedTransaction(id, 60000); if (!p) throw silent("cash leg");
  const st = await buyer.c.ptx.getStoredABI(p.transaction.abiReference), d = p.transaction.data;
  return { call: new ethers.Interface(st.abi).encodeFunctionData("transferLocked", [d.inputs, d.outputs, d.proof, d.data]), give: (atom) => ok("cash leg handed over", cash.using(buyer.c).delegateLock(buyer.v, { utxos: [state], delegate: atom })) };
}
async function full({ seller = A, buyer = B, bonds: n = BONDS, cash: m = CASH, tries = false } = {}) {
  const x = await bondLeg(seller, buyer, n), y = await cashLeg(buyer, seller, m), atom = await swap([[bonds, x.call], [cash, y.call]]), notes = {};
  await x.give(atom);
  if (tries) notes["the swap is run before Bank B has handed over its cash"] = await no(() => run(A, atom));
  await y.give(atom);
  await run(buyer, atom);
  if (tries) notes["the same swap is run a second time"] = await no(() => run(A, atom));
  return notes;
}
// Bank A sets bonds aside for a sale, changes its mind and takes them back with the way out that Paladin prepares together with the leg.
async function takeBack() {
  const x = await bondLeg(A, B, BONDS), sale = await swap([[bonds, x.call]]), undo = await swap([[bonds, x.back]]);
  await x.give(undo);
  await run(A, undo);
  return sale;
}
const S = {
  normal: { a: "small", b: "small", play: () => full({ tries: true }), moves: [BONDS, CASH] },
  "straight payment": { a: "small", b: "small", async play() { await ok("bonds paid", bonds.using(A.c).transfer(A.v, { to: B.v, amount: BONDS, data: "0x" })); await ok("cash paid", cash.using(B.c).transfer(B.v, { transfers: [{ to: A.v, amount: CASH, data: "0x" }] })); return {}; }, moves: [BONDS, CASH] },
  "sells everything": { a: BONDS, b: "small", play: () => full(), moves: [BONDS, CASH] },
  "holds its bonds in five pieces": { a: "small", b: "small", pieces: 5, play: () => full(), moves: [BONDS, CASH] },
  "sells 1 bond": { a: "small", b: "small", play: () => full({ bonds: 1e6, cash: 100e6 }), moves: [1e6, 100e6] },
  "sells 4,000 bonds": { a: "large", b: "large", play: () => full({ bonds: 4000e6, cash: 400000e6 }), moves: [4000e6, 400000e6] },
  "buys instead of sells": { a: "small", b: "small", swapped: true, play: () => full({ seller: B, buyer: A }), moves: [CASH, BONDS] },
  "takes the bonds back": { a: "small", b: "small", async play() { const sale = await takeBack(); return { "the sale is run after Bank A took its bonds back": await no(() => run(B, sale)) }; }, moves: [0, 0] },
  "Bank B is short of cash": { a: "small", b: "short", async play() {
    const count = async () => (await states("bankA")).length;
    const x = await bondLeg(A, B, BONDS); await wait(1500);
    const n = await count(), block = await besu.getBlockNumber();
    const own = await no(() => cashLeg(B, A, CASH)); await wait(1500);
    const more = (await count()) - n; let txs = 0;
    for (let b = block + 1, to = await besu.getBlockNumber(); b <= to; b++) txs += (await besu.getBlock(b)).transactions.length;
    const undo = await swap([[bonds, x.back]]); await x.give(undo); await run(A, undo);
    return { "Bank B tries to set aside 1,000 in cash": own, "records Bank A's node got from that try": more, "public transactions from that try": txs }; }, moves: [0, 0] },
  "price changes": { a: "small", b: "small", async play() { const sale = await takeBack(); await full({ cash: 900e6 }); return { "the old sale is run after the new trade": await no(() => run(B, sale)) }; }, moves: [BONDS, 900e6] },
  "every amount": { a: "cents", b: "cents", play: () => full(), moves: [BONDS, CASH] },
};

const book = record("paladin", NODES);
async function play(name, s, rep) {
  await newTokens();
  const [forA, forB] = s.swapped ? ["cash", "bonds"] : ["bonds", "cash"];
  const before = { a: balance(s.a, forA), b: balance(s.b, forB) }, pieces = s.pieces && parts(before.a, s.pieces);
  for (const piece of pieces ?? [before.a]) await hand(forA, A, piece);
  await hand(forB, B, before.b);
  if ((await until(forA, A, before.a)) !== before.a || (await until(forB, B, before.b)) !== before.b) throw silent("set-up");
  await wait(1500);
  const seen = {}; for (const n of NODES) seen[n] = new Set((await states(n)).map((x) => x.id));
  const from = await besu.getBlockNumber(), t0 = Date.now(), notes = await s.play();
  const expected = left(before, s.moves), after = { a: await until(forA, A, expected.a), b: await until(forB, B, expected.b) };
  await wait(1500);
  const to = await besu.getBlockNumber(), readers = {}, chain = [];
  for (const n of NODES) readers[n] = (await states(n)).filter((x) => !seen[n].has(x.id));
  for (let b = from + 1; b <= to; b++) for (const t of (await besu.send("eth_getBlockByNumber", [ethers.toQuantity(b), true])).transactions) { const rc = await besu.send("eth_getTransactionReceipt", [t.hash]); chain.push({ block: b, hash: t.hash, from: t.from, to: t.to, input: t.input, gasUsed: Number(rc.gasUsed), status: Number(rc.status), logs: rc.logs.map((l) => ({ address: l.address, topics: l.topics, data: l.data })) }); }
  book.add({ situation: name, repeat: rep, at: new Date(t0).toISOString(), before, pieces, after, expected, moves: s.moves, notes, tokens: { bonds: bonds.address, cash: cash.address } }, { readers, chain });
}
for (const [name, s] of Object.entries(S)) for (let rep = 1; rep <= REPEATS && (!only || only.includes(name)); rep++) for (let attempt = 1; ; attempt++) {
  try { await play(name, s, rep); break; } catch (e) {
    console.log(`paladin | ${name} ${rep}, try ${attempt} stopped: ${e.message.slice(0, 300)}`);
    if (attempt === 6) throw e;
  }
}
book.close();
