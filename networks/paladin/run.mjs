// Plays the 40 rounds on Paladin with its own atomic swap: bonds are a Noto token, cash is a Zeto token.
//   COIN_SECRET=... node networks/paladin/run.mjs [rounds]
// Node 1: the issuer of both tokens, who is also the Noto notary. Node 2: Bank A. Node 3: Bank B.
import fs from "node:fs";
import { gzipSync } from "node:zlib";
import { createRequire } from "node:module";
import { ethers } from "ethers";
import { BONDS, CASH, PRACTICE, SCORED, target } from "../coins.mjs";
const require = createRequire(import.meta.url);
const sdk = require("@lfdecentralizedtrust/paladin-sdk");
const PaladinClient = sdk.default;
const { NotoFactory, ZetoFactory, TransactionType } = sdk;

const NET = "paladin";
const ROUNDS = process.argv[2] ? process.argv[2].split(",").map(Number) : [...PRACTICE, ...SCORED];
const DIR = `${process.env.DATA ?? "data/networks"}/${NET}`;
fs.mkdirSync(DIR, { recursive: true });
const find = (n) => { const w = fs.readdirSync(new URL("./abis", import.meta.url), { recursive: true }).find((f) => f.endsWith(`/${n}.json`) || f === `${n}.json`); return JSON.parse(fs.readFileSync(new URL(`./abis/${w}`, import.meta.url), "utf8")); };
const atomJson = find("Atom"), factoryJson = find("AtomFactory");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const step = (m) => process.env.VERBOSE && console.log(new Date().toISOString().slice(11, 19), m);

const URLS = { issuer: "http://127.0.0.1:31548", bankA: "http://127.0.0.1:31648", bankB: "http://127.0.0.1:31748" };
const besu = new ethers.JsonRpcProvider("http://127.0.0.1:31545");
const c = Object.fromEntries(Object.entries(URLS).map(([k, url]) => [k, new PaladinClient({ url })]));
const raw = async (node, method, ...params) => { const r = await (await fetch(URLS[node], { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json(); if (r.error) throw new Error(`${method}: ${r.error.message}`); return r.result; };

process.on("uncaughtException", (e) => { console.error("ERROR", e.message, JSON.stringify(e.response?.data?.error ?? "").slice(0, 600)); process.exit(1); });

// The token domains load a little after the nodes start.
for (const n of Object.keys(URLS)) for (let i = 0; ; i++) {
  const d = await raw(n, "domain_listDomains").catch((e) => [e.message]);
  if (d.includes("noto") && d.includes("zeto")) break;
  if (i === 0 || i % 12 === 0) step(`${n} has the domains ${JSON.stringify(d)}`);
  if (i > 100) throw new Error("the token domains did not load");
  await wait(5000);
}

const [issuer] = c.issuer.getVerifiers("issuer@node1");
const [A] = c.bankA.getVerifiers("banka@node2");
const [B] = c.bankB.getVerifiers("bankb@node3");
const ok = async (what, future, ms = 45000) => { const r = await future.waitForReceipt(ms); if (!r || r.success === false) throw new Error(`${what}: ${JSON.stringify(r)}`); step(what); return r; };

const send = async (client, tx) => { const id = await client.ptx.sendTransaction({ type: TransactionType.PUBLIC, ...tx }); const r = await client.pollForReceipt(id, 120000); if (!r || r.success === false) throw new Error(`${tx.function}: ${JSON.stringify(r)}`); return r; };
const factory = (await send(c.issuer, { abi: factoryJson.abi, bytecode: factoryJson.bytecode, function: "", from: issuer.lookup, data: {} })).contractAddress;
let cash, bonds, schemas = {};
async function newTokens() {
  cash = await new ZetoFactory(c.issuer, "zeto").newZeto(issuer, { tokenName: "Zeto_Anon" }).waitForDeploy(120000);
  bonds = await new NotoFactory(c.issuer, "noto").newNoto(issuer, { name: "TBOND", symbol: "TBOND", notary: issuer, notaryMode: "basic" }).waitForDeploy(120000);
  if (!cash || !bonds) throw new Error("the tokens were not deployed");
  for (const n of Object.keys(URLS)) { schemas[n] = []; for (const [dom, t] of [["noto", bonds], ["zeto", cash]]) for (const s of await raw(n, "pstate_listSchemas", dom)) schemas[n].push({ dom, address: t.address, id: s.id, name: s.signature }); }
  await wait(2000);
  console.log(`${NET} tokens: bonds ${bonds.address}, cash ${cash.address}, swap factory ${factory}`);
}
await newTokens();

const bal = { A: async () => Number((await bonds.using(c.bankA).balanceOf(A, { account: A.lookup })).totalBalance), B: async () => Number((await cash.using(c.bankB).balanceOf(B, { account: B.lookup })).totalBalance) };
const until = async (what, f, want) => { let v; for (let i = 0; i < 240; i++) { v = await f(); if (v === want) return; await wait(500); } throw new Error(`${what}: ${v} instead of ${want}`); };

async function setBalances(round) {
  const a = await bal.A(), b = await bal.B();
  if (a) await ok("bonds back", bonds.using(c.bankA).transfer(A, { to: issuer, amount: a, data: "0x" }));
  if (b) await ok("cash back", cash.using(c.bankB).transfer(B, { transfers: [{ to: issuer, amount: b, data: "0x" }] }));
  await ok("bonds out", bonds.mint(issuer, { to: A, amount: target(NET, round, "A"), data: "0x" }));
  await ok("cash out", cash.mint(issuer, { mints: [{ to: B, amount: target(NET, round, "B"), data: "0x" }] }));
  await until("Bank A's bonds", bal.A, target(NET, round, "A"));
  await until("Bank B's cash", bal.B, target(NET, round, "B"));
}

async function trade() {
  let r = await ok("bonds locked", bonds.using(c.bankA).lock(A, { amount: BONDS, data: "0x" }));
  r = await c.bankA.ptx.getTransactionReceiptFull(r.id);
  const lockId = r.domainReceipt.lockInfo.lockId;
  r = await ok("bond leg prepared", bonds.using(c.bankA).prepareUnlock(A, { lockId, from: A, recipients: [{ to: B, amount: BONDS }], unlockData: "0x", data: "0x" }));
  r = await c.bankA.ptx.getTransactionReceiptFull(r.id);
  const bondCall = r.domainReceipt.lockInfo.unlockCall;
  r = await ok("cash locked", cash.using(c.bankB).lock(B, { amount: CASH, delegate: await B.address() }));
  let state;
  for (let i = 0; i < 120 && !state; i++) { state = (await c.bankB.ptx.getStateReceipt(r.id))?.confirmed?.find((s) => s.data.locked)?.id; if (!state) await wait(500); }
  const id = await cash.using(c.bankB).prepareTransferLocked(B, { lockedInputs: [state], delegate: B.lookup, transfers: [{ to: A, amount: CASH, data: "0x" }] }).id;
  const p = await c.bankB.pollForPreparedTransaction(id, 120000);
  const { abi } = await c.bankB.ptx.getStoredABI(p.transaction.abiReference);
  const d = p.transaction.data;
  const cashCall = new ethers.Interface(abi).encodeFunctionData("transferLocked", [d.inputs, d.outputs, d.proof, d.data]);
  step("cash leg prepared");
  const made = await send(c.issuer, { abi: factoryJson.abi, function: "create", from: issuer.lookup, to: factory, data: { operations: [{ contractAddress: bonds.address, callData: bondCall }, { contractAddress: cash.address, callData: cashCall }] } });
  const ev = await c.issuer.bidx.decodeTransactionEvents(made.transactionHash, factoryJson.abi, "");
  const atom = ev.find((e) => e.soliditySignature.startsWith("event AtomDeployed")).data.addr;
  await ok("bond leg handed to the swap", bonds.using(c.bankA).delegateLock(A, { lockId, delegate: atom, data: "0x" }));
  await ok("cash leg handed to the swap", cash.using(c.bankB).delegateLock(B, { utxos: [state], delegate: atom }));
  const done = await send(c.bankB, { abi: atomJson.abi, function: "execute", from: B.lookup, to: atom, data: {} });
  step("swapped");
  return done.transactionHash;
}

// Everything a node holds about the two tokens: every private state it was given, with its contents.
async function states(node) {
  const out = [];
  for (const s of schemas[node]) for (const x of await raw(node, "pstate_queryContractStates", s.dom, s.address, s.id, { limit: 10000, sort: [".created"] }, "all")) out.push({ token: s.dom, schema: s.name, id: x.id, created: x.created, data: x.data });
  return out;
}
const seen = Object.fromEntries(Object.keys(URLS).map((n) => [n, new Set()]));

// A step sometimes never gets its receipt. Then the round is played again from the start with new tokens, and the log says so.
for (const i of ROUNDS) for (let attempt = 1; ; attempt++) {
  try { await play(i); break; } catch (e) {
    console.log(`${NET} round ${i}, try ${attempt} stopped: ${e.message.slice(0, 200)}`);
    if (attempt === 5) throw e;
    await newTokens();
  }
}
async function play(i) {
  const t0 = Date.now();
  await setBalances(i);
  await wait(1500);
  for (const n of Object.keys(URLS)) for (const s of await states(n)) seen[n].add(s.id);
  const from = await besu.getBlockNumber();
  const settled = await trade();
  await until("Bank A's bonds after", bal.A, target(NET, i, "A") - BONDS);
  await until("Bank B's cash after", bal.B, target(NET, i, "B") - CASH);
  await wait(1500);
  const to = await besu.getBlockNumber();
  const readers = {};
  for (const n of Object.keys(URLS)) readers[n] = (await states(n)).filter((s) => !seen[n].has(s.id));
  const chain = [];
  for (let b = from + 1; b <= to; b++) {
    const blk = await besu.send("eth_getBlockByNumber", [ethers.toQuantity(b), true]);
    for (const t of blk.transactions) { const rc = await besu.send("eth_getTransactionReceipt", [t.hash]); chain.push({ block: b, time: Number(blk.timestamp), hash: t.hash, from: t.from, to: t.to, input: t.input, gasUsed: Number(rc.gasUsed), logs: rc.logs.map((l) => ({ address: l.address, topics: l.topics, data: l.data })) }); }
  }
  fs.writeFileSync(`${DIR}/R${String(i).padStart(2, "0")}.json.gz`, gzipSync(JSON.stringify({ network: NET, round: i, settled, tokens: { bonds: bonds.address, cash: cash.address }, readers, chain })));
  console.log(`${NET} round ${i} settled in ${((Date.now() - t0) / 1000).toFixed(0)} s; private states given to each node: ${Object.entries(readers).map(([k, v]) => `${k} ${v.length}`).join(", ")}; public transactions ${chain.length}`);
}
