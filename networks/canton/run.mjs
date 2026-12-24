// Plays the 40 rounds on a local Canton network, once per version of the token standard.
//   COIN_SECRET=... node networks/canton/run.mjs v1|v2 [rounds]
import fs from "node:fs";
import { gzipSync } from "node:zlib";
import { BONDS, CASH, PRACTICE, SCORED, dec, target } from "../coins.mjs";
import * as C from "./api.mjs";

const V = process.argv[2];
const NET = `canton-${V}`;
const ROUNDS = process.argv[3] ? process.argv[3].split(",").map(Number) : [...PRACTICE, ...SCORED];
const DIR = process.env.DATA ?? "data/networks";
fs.mkdirSync(`${DIR}/${NET}`, { recursive: true });

const P = {};
for (const [k, node] of [["BankA", "bankA"], ["BankB", "bankB"], ["BankC", "bankC"], ["Venue", "venue"], ["BondIssuer", "registry"], ["CashIssuer", "registry"]]) P[k] = await C.party(node, `${k}-${V}-${Date.now().toString(36)}`);
const nodeOf = { [P.BankA]: "bankA", [P.BankB]: "bankB", [P.Venue]: "venue", [P.BondIssuer]: "registry", [P.CashIssuer]: "registry" };
const meta = { values: {} };
const bare = { context: { values: {} }, meta };
const now = (plus = 0) => new Date(Date.now() + plus * 1000).toISOString();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const T1 = "#splice-test-token-v1:Splice.Testing.Tokens.TestTokenV1:";
const T2 = "#splice-test-token-v2:Splice.Testing.Tokens.TestTokenV2";
const APP1 = "#splice-token-test-trading-app:Splice.Testing.Apps.TradingApp:";
const APP2 = "#splice-token-test-trading-app-v2:Splice.Testing.Apps.TradingAppV2:";
const I = (pkg, mod, name) => `#splice-api-token-${pkg}:Splice.Api.Token.${mod}:${name}`;
const RULES = V === "v1" ? `${T1}TokenRules` : `${T2}:TokenRules`;
const TOKEN = V === "v1" ? `${T1}Token` : `${T2}.Holding:Token`;

for (const admin of [P.BondIssuer, P.CashIssuer]) await C.submit("registry", admin, [C.create(RULES, { admin })]);
const rules = Object.fromEntries((await C.active("registry", RULES, true)).filter((c) => [P.BondIssuer, P.CashIssuer].includes(c.createArgument.admin)).map((c) => [c.createArgument.admin, c]));
const ID = { [P.BondIssuer]: "TBOND", [P.CashIssuer]: "TCASH" };
const account = (owner) => ({ owner, provider: null, id: "" });
const ctx = (admin) => (V === "v1" ? bare : { context: { values: { "testTokenV2/accountConfigs": { tag: "AV_List", value: [] }, "testTokenV2/tokenRules": { tag: "AV_ContractId", value: rules[admin].contractId } } }, meta });
const D = (...admins) => admins.map((a) => C.disclose(rules[a]));

const ownerOf = (c) => (V === "v1" ? c.createArgument.holding.owner : c.createArgument.holding.account.owner);
export const holdings = async (who, admin) => (await C.active(nodeOf[who], TOKEN)).filter((c) => ownerOf(c) === who && c.createArgument.holding.instrumentId.admin === admin);
const sum = (list) => list.reduce((s, c) => s + Math.round(Number(c.createArgument.holding.amount) * 1e6), 0);

// The issuer hands out exactly the amount the coin asks for; before that the bank gives everything it has left back.
async function setBalance(who, admin, amount) {
  const left = await holdings(who, admin);
  if (left.length) await move(who, admin, admin, sum(left), left);
  if (V === "v1") {
    const t = await C.submit("registry", admin, [C.create(TOKEN, { holding: { owner: admin, instrumentId: { admin, id: ID[admin] }, amount: dec(amount), lock: null, meta } })]);
    await move(admin, who, admin, amount, C.created(t, ":Token"));
  } else {
    const t = await C.submit("registry", admin, [C.exercise(RULES, rules[admin].contractId, "TokenRules_OfferMint", { receiver: account(who), amount: dec(amount), instrumentId: { admin, id: ID[admin] }, offeredAt: now(-2), receiverConfig: { admin, account: account(who), ownerConfig: { canInitiate: true, mustApprove: true }, providerConfig: { canInitiate: false, mustApprove: false } } })]);
    await accept(who, admin, t);
  }
}
async function move(from, to, admin, amount, inputs) {
  const common = { amount: dec(amount), instrumentId: { admin, id: ID[admin] }, requestedAt: now(-2), executeBefore: now(3600), inputHoldingCids: inputs.map((c) => c.contractId), meta };
  const t = V === "v1"
    ? await C.submit(nodeOf[from], from, [C.exercise(I("transfer-instruction-v1", "TransferInstructionV1", "TransferFactory"), rules[admin].contractId, "TransferFactory_Transfer", { expectedAdmin: admin, transfer: { sender: from, receiver: to, ...common }, extraArgs: bare })], D(admin))
    : await C.submit(nodeOf[from], from, [C.exercise(I("transfer-instruction-v2", "TransferInstructionV2", "TransferFactory"), rules[admin].contractId, "TransferFactory_Transfer", { transfer: { sender: account(from), receiver: account(to), ...common }, extraArgs: ctx(admin), actors: [from] })], D(admin));
  await accept(to, admin, t);
}
async function accept(who, admin, tx) {
  const offer = C.created(tx, "TokenTransferOffer")[0];
  const [pkg, mod] = V === "v1" ? ["transfer-instruction-v1", "TransferInstructionV1"] : ["transfer-instruction-v2", "TransferInstructionV2"];
  const locked = V === "v1" ? [] : (await C.active("registry", TOKEN, true)).filter((c) => c.createArgument.holding.lock && (offer.createArgument.transfer.inputHoldingCids ?? []).includes(c.contractId)).map(C.disclose);
  await C.submit(nodeOf[who], who, [C.exercise(I(pkg, mod, "TransferInstruction"), offer.contractId, "TransferInstruction_Accept", V === "v1" ? { extraArgs: bare } : { actors: [who], extraArgs: ctx(admin) })], [...D(admin), ...locked]);
}
async function find(node, tpl, test, blob = false) {
  for (let i = 0; i < 60; i++) { const c = (await C.active(node, tpl, blob)).filter(test); if (c.length) return c; await wait(250); }
  throw new Error(`${node}: no ${tpl}`);
}

async function tradeV1(ref) {
  const legs = { bonds: { sender: P.BankA, receiver: P.BankB, amount: dec(BONDS), instrumentId: { admin: P.BondIssuer, id: "TBOND" }, meta: { values: { ref } } }, cash: { sender: P.BankB, receiver: P.BankA, amount: dec(CASH), instrumentId: { admin: P.CashIssuer, id: "TCASH" }, meta: { values: { ref } } } };
  const mine = (c) => JSON.stringify(c.createArgument).includes(`"${ref}"`);
  const prop = C.created(await C.submit("bankA", P.BankA, [C.create(`${APP1}OTCTradeProposal`, { venue: P.Venue, tradeCid: null, transferLegs: legs, approvers: [P.BankA] })]), "OTCTradeProposal")[0];
  await find("bankB", `${APP1}OTCTradeProposal`, (c) => c.contractId === prop.contractId);
  const both = C.created(await C.submit("bankB", P.BankB, [C.exercise(`${APP1}OTCTradeProposal`, prop.contractId, "OTCTradeProposal_Accept", { approver: P.BankB })]), "OTCTradeProposal")[0];
  await find("venue", `${APP1}OTCTradeProposal`, (c) => c.contractId === both.contractId);
  const trade = C.created(await C.submit("venue", P.Venue, [C.exercise(`${APP1}OTCTradeProposal`, both.contractId, "OTCTradeProposal_InitiateSettlement", { prepareUntil: now(1800), settleBefore: now(3600) })]), ":OTCTrade")[0];
  const a = trade.createArgument;
  const settlement = { executor: P.Venue, settlementRef: { id: "OTCTradeProposal", cid: a.tradeCid }, requestedAt: a.createdAt, allocateBefore: a.prepareUntil, settleBefore: a.settleBefore, meta };
  const allocate = async (who, leg, admin) => {
    await find(nodeOf[who], `${APP1}OTCTrade`, (c) => c.contractId === trade.contractId);
    await C.submit(nodeOf[who], who, [C.exercise(I("allocation-instruction-v1", "AllocationInstructionV1", "AllocationFactory"), rules[admin].contractId, "AllocationFactory_Allocate", { expectedAdmin: admin, allocation: { settlement, transferLegId: leg, transferLeg: legs[leg] }, requestedAt: now(-2), inputHoldingCids: (await holdings(who, admin)).map((c) => c.contractId), extraArgs: bare })], D(admin));
  };
  await allocate(P.BankA, "bonds", P.BondIssuer);
  await allocate(P.BankB, "cash", P.CashIssuer);
  let al = [];
  for (let i = 0; i < 60 && al.length < 2; i++) { al = (await C.active("venue", `${T1}TokenAllocation`)).filter(mine); await wait(200); }
  const cid = (leg) => al.find((c) => c.createArgument.allocation.transferLegId === leg).contractId;
  return C.submit("venue", P.Venue, [C.exercise(`${APP1}OTCTrade`, trade.contractId, "OTCTrade_Settle", { allocationsWithContext: { bonds: { _1: cid("bonds"), _2: bare }, cash: { _1: cid("cash"), _2: bare } } })]);
}

async function tradeV2(ref) {
  const leg = (admin, id, from, to, amount) => ({ admin, leg: { transferLegId: id, sender: account(from), receiver: account(to), amount: dec(amount), instrumentId: ID[admin], meta: { values: { ref } } } });
  const tradeLegs = [leg(P.BondIssuer, "bonds", P.BankA, P.BankB, BONDS), leg(P.CashIssuer, "cash", P.BankB, P.BankA, CASH)];
  const trade = C.created(await C.submit("venue", P.Venue, [C.create(`${APP2}OTCTrade`, { venue: P.Venue, tradeLegs, createdAt: now(-2), settleAt: now(1800), settlementDeadline: now(3600) })]), ":OTCTrade")[0];
  const reqs = C.created(await C.submit("venue", P.Venue, [C.exercise(`${APP2}OTCTrade`, trade.contractId, "OTCTrade_RequestAllocations", {})]), "OTCTradeAllocationRequest");
  for (const who of [P.BankA, P.BankB]) {
    const [req] = await find(nodeOf[who], `${APP2}OTCTradeAllocationRequest`, (c) => reqs.some((r) => r.contractId === c.contractId) && c.createArgument.allocations[0].authorizer.owner === who);
    for (const allocation of req.createArgument.allocations) {
      const sends = allocation.transferLegSides.some((l) => l.side === "SenderSide");
      await C.submit(nodeOf[who], who, [C.exercise(I("allocation-instruction-v2", "AllocationInstructionV2", "AllocationFactory"), rules[allocation.admin].contractId, "AllocationFactory_Allocate", { settlement: req.createArgument.settlement, allocation, requestedAt: now(-2), inputHoldingCids: sends ? (await holdings(who, allocation.admin)).map((c) => c.contractId) : [], extraArgs: ctx(allocation.admin), actors: [who] })], D(allocation.admin));
    }
  }
  let al = [];
  for (let i = 0; i < 60 && al.length < 4; i++) { al = (await C.active("venue", `${T2}.Allocation:TokenAllocationV2`)).filter((c) => c.createArgument.settlement.cid === trade.contractId); await wait(200); }
  const batch = (admin) => [admin, { tag: "SettlementBatchV2", value: { allocationCids: al.filter((c) => c.createArgument.allocation.admin === admin).map((c) => c.contractId), missingAllocations: [], factoryCid: rules[admin].contractId, extraArgs: ctx(admin) } }];
  const lockedCids = al.flatMap((c) => (Array.isArray(c.createArgument.lockedTokens) ? c.createArgument.lockedTokens.map((x) => x[1]) : Object.values(c.createArgument.lockedTokens)).flat());
  const locked = (await C.active("registry", TOKEN, true)).filter((c) => lockedCids.includes(c.contractId)).map(C.disclose);
  // The venue gets the two locked tokens shown so that it can settle. They hold the traded amounts and nothing more.
  const shown = locked.length && (await C.active("registry", TOKEN)).filter((c) => lockedCids.includes(c.contractId)).map((c) => Math.round(Number(c.createArgument.holding.amount) * 1e6)).sort((a, b) => a - b);
  if (JSON.stringify(shown) !== JSON.stringify([BONDS, CASH])) throw new Error(`the venue was shown ${JSON.stringify(shown)}`);
  return C.submit("venue", P.Venue, [C.exercise(`${APP2}OTCTrade`, trade.contractId, "OTCTrade_Settle", { batchesByAdmin: [batch(P.BondIssuer), batch(P.CashIssuer)], allocationRequests: reqs.map((r) => r.contractId) })], [...D(P.BondIssuer, P.CashIssuer), ...locked]);
}

const start = Object.fromEntries(await Promise.all(Object.keys(C.NODES).map(async (n) => [n, await C.end(n)])));
for (const i of ROUNDS) {
  const t0 = Date.now();
  await setBalance(P.BankA, P.BondIssuer, target(NET, i, "A"));
  await setBalance(P.BankB, P.CashIssuer, target(NET, i, "B"));
  const from = Object.fromEntries(await Promise.all(Object.keys(C.NODES).map(async (n) => [n, await C.end(n)])));
  const done = await (V === "v1" ? tradeV1 : tradeV2)(`trade-${i}`);
  await wait(400);
  const left = { bankABonds: sum(await holdings(P.BankA, P.BondIssuer)), bankBCash: sum(await holdings(P.BankB, P.CashIssuer)) };
  if (left.bankABonds !== target(NET, i, "A") - BONDS || left.bankBCash !== target(NET, i, "B") - CASH) throw new Error(`round ${i}: the trade did not settle: ${JSON.stringify(left)}`);
  const seen = {};
  for (const n of Object.keys(C.NODES)) seen[n] = await C.updates(n, from[n], await C.end(n));
  const name = `R${String(i).padStart(2, "0")}`;
  fs.writeFileSync(`${DIR}/${NET}/${name}.json.gz`, gzipSync(JSON.stringify({ network: NET, round: i, settled: done.updateId, at: done.effectiveAt, readers: seen })));
  console.log(`${NET} round ${i} settled in ${((Date.now() - t0) / 1000).toFixed(1)} s; transactions given to each node: ${Object.entries(seen).map(([k, v]) => `${k} ${v.length}`).join(", ")}`);
}
// Everything each node was given since the first round, set-up included.
for (const n of Object.keys(C.NODES)) fs.writeFileSync(`${DIR}/${NET}/node-${n}.json.gz`, gzipSync(JSON.stringify(await C.updates(n, start[n], await C.end(n)))));
