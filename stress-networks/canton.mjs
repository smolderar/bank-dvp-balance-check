// Tries to make a local Canton network give away a bank's balance: eleven situations, three times each.
//   node stress-networks/canton.mjs v1|v2 [situations] [repeats]
import { BONDS, CASH, balance, dec, left, parts, record, refused, wait } from "./common.mjs";
import * as C from "../networks/canton/api.mjs";

const V = process.argv[2], NET = `canton-${V}`;
const only = process.argv[3] && process.argv[3].split(","), REPEATS = Number(process.argv[4] ?? 3);
const P = {};
for (const [k, node] of [["BankA", "bankA"], ["BankB", "bankB"], ["BankC", "bankC"], ["Venue", "venue"], ["BondIssuer", "registry"], ["CashIssuer", "registry"]]) P[k] = await C.party(node, `${k}-s${V}-${Date.now().toString(36)}`);
const nodeOf = { [P.BankA]: "bankA", [P.BankB]: "bankB", [P.Venue]: "venue", [P.BondIssuer]: "registry", [P.CashIssuer]: "registry" };
const meta = { values: {} }, bare = { context: { values: {} }, meta };
const now = (s = 0) => new Date(Date.now() + s * 1000).toISOString();
const T1 = "#splice-test-token-v1:Splice.Testing.Tokens.TestTokenV1:", T2 = "#splice-test-token-v2:Splice.Testing.Tokens.TestTokenV2";
const APP1 = "#splice-token-test-trading-app:Splice.Testing.Apps.TradingApp:", APP2 = "#splice-token-test-trading-app-v2:Splice.Testing.Apps.TradingAppV2:";
const I = (pkg, mod, name) => `#splice-api-token-${pkg}:Splice.Api.Token.${mod}:${name}`;
const v1 = V === "v1", RULES = v1 ? `${T1}TokenRules` : `${T2}:TokenRules`, TOKEN = v1 ? `${T1}Token` : `${T2}.Holding:Token`, ALLOCATION = v1 ? `${T1}TokenAllocation` : `${T2}.Allocation:TokenAllocationV2`;
for (const admin of [P.BondIssuer, P.CashIssuer]) await C.submit("registry", admin, [C.create(RULES, { admin })]);
const rules = Object.fromEntries((await C.active("registry", RULES, true)).filter((c) => [P.BondIssuer, P.CashIssuer].includes(c.createArgument.admin)).map((c) => [c.createArgument.admin, c]));
const ID = { [P.BondIssuer]: "TBOND", [P.CashIssuer]: "TCASH" };
const account = (owner) => ({ owner, provider: null, id: "" });
const ctx = (admin) => (v1 ? bare : { context: { values: { "testTokenV2/accountConfigs": { tag: "AV_List", value: [] }, "testTokenV2/tokenRules": { tag: "AV_ContractId", value: rules[admin].contractId } } }, meta });
const D = (...admins) => admins.map((a) => C.disclose(rules[a]));
const micro = (c) => Math.round(Number(c.createArgument.holding.amount) * 1e6);
const holdings = async (who, admin) => (await C.active(nodeOf[who], TOKEN)).filter((c) => (v1 ? c.createArgument.holding.owner : c.createArgument.holding.account.owner) === who && c.createArgument.holding.instrumentId.admin === admin && !c.createArgument.holding.lock);
const total = async (who, admin) => (await holdings(who, admin)).reduce((s, c) => s + micro(c), 0);

async function accept(who, admin, tx) {
  const offer = C.created(tx, "TokenTransferOffer")[0];
  const locked = v1 ? [] : (await C.active("registry", TOKEN, true)).filter((c) => c.createArgument.holding.lock && (offer.createArgument.transfer.inputHoldingCids ?? []).includes(c.contractId)).map(C.disclose);
  await C.submit(nodeOf[who], who, [C.exercise(v1 ? I("transfer-instruction-v1", "TransferInstructionV1", "TransferInstruction") : I("transfer-instruction-v2", "TransferInstructionV2", "TransferInstruction"), offer.contractId, "TransferInstruction_Accept", v1 ? { extraArgs: bare } : { actors: [who], extraArgs: ctx(admin) })], [...D(admin), ...locked]);
}
async function pay(from, to, admin, amount, inputs) {
  const common = { amount: dec(amount), instrumentId: { admin, id: ID[admin] }, requestedAt: now(-2), executeBefore: now(3600), inputHoldingCids: inputs.map((c) => c.contractId), meta };
  await accept(to, admin, await C.submit(nodeOf[from], from, [C.exercise(v1 ? I("transfer-instruction-v1", "TransferInstructionV1", "TransferFactory") : I("transfer-instruction-v2", "TransferInstructionV2", "TransferFactory"), rules[admin].contractId, "TransferFactory_Transfer",
    v1 ? { expectedAdmin: admin, transfer: { sender: from, receiver: to, ...common }, extraArgs: bare } : { transfer: { sender: account(from), receiver: account(to), ...common }, extraArgs: ctx(admin), actors: [from] })], D(admin)));
}
async function hand(who, admin, amount) {
  if (v1) return pay(admin, who, admin, amount, C.created(await C.submit("registry", admin, [C.create(TOKEN, { holding: { owner: admin, instrumentId: { admin, id: ID[admin] }, amount: dec(amount), lock: null, meta } })]), ":Token"));
  const config = { admin, account: account(who), ownerConfig: { canInitiate: true, mustApprove: true }, providerConfig: { canInitiate: false, mustApprove: false } };
  await accept(who, admin, await C.submit("registry", admin, [C.exercise(RULES, rules[admin].contractId, "TokenRules_OfferMint", { receiver: account(who), amount: dec(amount), instrumentId: { admin, id: ID[admin] }, offeredAt: now(-2), receiverConfig: config })]));
}
async function find(node, tpl, test) {
  for (let i = 0; i < 60; i++) { const c = (await C.active(node, tpl)).filter(test); if (c.length) return c; await wait(250); }
  throw new Error(`${node}: no ${tpl}`);
}

// One trade that can be stopped at any point. seller gives bonds, buyer gives cash.
async function deal({ seller = P.BankA, buyer = P.BankB, bonds = BONDS, cash = CASH, until = [1800, 3600] }) {
  const legs = [["bonds", P.BondIssuer, seller, buyer, bonds], ["cash", P.CashIssuer, buyer, seller, cash]];
  let trade, reqs, settlement;
  if (v1) {
    const transferLegs = Object.fromEntries(legs.map(([id, admin, sender, receiver, amount]) => [id, { sender, receiver, amount: dec(amount), instrumentId: { admin, id: ID[admin] }, meta }]));
    const prop = C.created(await C.submit(nodeOf[seller], seller, [C.create(`${APP1}OTCTradeProposal`, { venue: P.Venue, tradeCid: null, transferLegs, approvers: [seller] })]), "OTCTradeProposal")[0];
    await find(nodeOf[buyer], `${APP1}OTCTradeProposal`, (c) => c.contractId === prop.contractId);
    const both = C.created(await C.submit(nodeOf[buyer], buyer, [C.exercise(`${APP1}OTCTradeProposal`, prop.contractId, "OTCTradeProposal_Accept", { approver: buyer })]), "OTCTradeProposal")[0];
    await find("venue", `${APP1}OTCTradeProposal`, (c) => c.contractId === both.contractId);
    trade = C.created(await C.submit("venue", P.Venue, [C.exercise(`${APP1}OTCTradeProposal`, both.contractId, "OTCTradeProposal_InitiateSettlement", { prepareUntil: now(until[0]), settleBefore: now(until[1]) })]), ":OTCTrade")[0];
    const a = trade.createArgument;
    settlement = { executor: P.Venue, settlementRef: { id: "OTCTradeProposal", cid: a.tradeCid }, requestedAt: a.createdAt, allocateBefore: a.prepareUntil, settleBefore: a.settleBefore, meta };
  } else {
    const tradeLegs = legs.map(([transferLegId, admin, from, to, amount]) => ({ admin, leg: { transferLegId, sender: account(from), receiver: account(to), amount: dec(amount), instrumentId: ID[admin], meta } }));
    trade = C.created(await C.submit("venue", P.Venue, [C.create(`${APP2}OTCTrade`, { venue: P.Venue, tradeLegs, createdAt: now(-2), settleAt: now(until[0]), settlementDeadline: now(until[1]) })]), ":OTCTrade")[0];
    reqs = C.created(await C.submit("venue", P.Venue, [C.exercise(`${APP2}OTCTrade`, trade.contractId, "OTCTrade_RequestAllocations", {})]), "OTCTradeAllocationRequest");
  }
  // The bank sets aside what it owes for this trade. "instead" lets it set aside another amount than agreed.
  const setAside = async (who, instead) => {
    const [id, admin, sender, receiver, amount] = legs.find((l) => l[2] === who);
    if (v1) {
      await find(nodeOf[who], `${APP1}OTCTrade`, (c) => c.contractId === trade.contractId);
      return C.submit(nodeOf[who], who, [C.exercise(I("allocation-instruction-v1", "AllocationInstructionV1", "AllocationFactory"), rules[admin].contractId, "AllocationFactory_Allocate", { expectedAdmin: admin, allocation: { settlement, transferLegId: id, transferLeg: { sender, receiver, amount: dec(instead ?? amount), instrumentId: { admin, id: ID[admin] }, meta } }, requestedAt: now(-2), inputHoldingCids: (await holdings(who, admin)).map((c) => c.contractId), extraArgs: bare })], D(admin));
    }
    const [req] = await find(nodeOf[who], `${APP2}OTCTradeAllocationRequest`, (c) => reqs.some((r) => r.contractId === c.contractId) && c.createArgument.allocations[0].authorizer.owner === who);
    for (const agreed of req.createArgument.allocations) {
      const allocation = structuredClone(agreed), sends = allocation.transferLegSides.some((l) => l.side === "SenderSide");
      if (sends && instead) allocation.transferLegSides[0].amount = dec(instead);
      await C.submit(nodeOf[who], who, [C.exercise(I("allocation-instruction-v2", "AllocationInstructionV2", "AllocationFactory"), rules[allocation.admin].contractId, "AllocationFactory_Allocate", { settlement: req.createArgument.settlement, allocation, requestedAt: now(-2), inputHoldingCids: sends ? (await holdings(who, allocation.admin)).map((c) => c.contractId) : [], extraArgs: ctx(allocation.admin), actors: [who] })], D(allocation.admin));
    }
  };
  const mine = (c) => (v1 ? c.createArgument.allocation.settlement.settlementRef.cid === settlement.settlementRef.cid : c.createArgument.settlement.cid === trade.contractId);
  const settle = async (want) => {
    let al = [];
    for (let i = 0; i < 40 && al.length < want; i++) { al = (await C.active("venue", ALLOCATION)).filter(mine); await wait(200); }
    if (v1) return C.submit("venue", P.Venue, [C.exercise(`${APP1}OTCTrade`, trade.contractId, "OTCTrade_Settle", { allocationsWithContext: Object.fromEntries(al.map((c) => [c.createArgument.allocation.transferLegId, { _1: c.contractId, _2: bare }])) })]);
    const batch = (admin) => [admin, { tag: "SettlementBatchV2", value: { allocationCids: al.filter((c) => c.createArgument.allocation.admin === admin).map((c) => c.contractId), missingAllocations: [], factoryCid: rules[admin].contractId, extraArgs: ctx(admin) } }];
    const cids = al.flatMap((c) => (Array.isArray(c.createArgument.lockedTokens) ? c.createArgument.lockedTokens.map((x) => x[1]) : Object.values(c.createArgument.lockedTokens)).flat());
    const locked = (await C.active("registry", TOKEN, true)).filter((c) => cids.includes(c.contractId));
    // The venue is shown the locked tokens so that it can settle. They must hold the traded amounts and nothing more.
    const known = (await C.active("registry", TOKEN)).filter((c) => cids.includes(c.contractId)).map(micro);
    if (known.some((x) => ![bonds, cash, ...shown].includes(x))) throw new Error(`the venue would be shown ${known}`);
    return C.submit("venue", P.Venue, [C.exercise(`${APP2}OTCTrade`, trade.contractId, "OTCTrade_Settle", { batchesByAdmin: [batch(P.BondIssuer), batch(P.CashIssuer)], allocationRequests: reqs.map((r) => r.contractId) })], [...D(P.BondIssuer, P.CashIssuer), ...locked.map(C.disclose)]);
  };
  const shown = [];
  const takeBack = async (who) => {
    const own = (await C.active(nodeOf[who], ALLOCATION)).filter(mine).filter((c) => (v1 ? c.createArgument.allocation.transferLeg.sender : c.createArgument.allocation.authorizer.owner) === who);
    for (const c of own) await C.submit(nodeOf[who], who, [C.exercise(v1 ? I("allocation-v1", "AllocationV1", "Allocation") : I("allocation-v2", "AllocationV2", "Allocation"), c.contractId, "Allocation_Withdraw", v1 ? { extraArgs: bare } : { actors: [who], extraArgs: ctx(c.createArgument.allocation.admin) })], v1 ? [] : D(c.createArgument.allocation.admin));
    return own.length;
  };
  return { setAside, settle, takeBack, shown };
}
const full = async (terms) => { const d = await deal(terms); await d.setAside(terms.seller ?? P.BankA); await d.setAside(terms.buyer ?? P.BankB); await d.settle(v1 ? 2 : 4); return d; };

// a and b are what Bank A and Bank B hold at the start: Bank A bonds and Bank B cash, unless the situation says otherwise.
const S = {
  normal: { a: "small", b: "small", async play() { const d = await deal({}); await d.setAside(P.BankA); const early = await refused(() => d.settle(1)); await d.setAside(P.BankB); await d.settle(v1 ? 2 : 4); return { "the venue tries to settle before Bank B has set anything aside": early, "the venue settles the same trade a second time": await refused(() => d.settle(0)) }; }, moves: [BONDS, CASH] },
  "straight payment": { a: "small", b: "small", async play() { await pay(P.BankA, P.BankB, P.BondIssuer, BONDS, await holdings(P.BankA, P.BondIssuer)); await pay(P.BankB, P.BankA, P.CashIssuer, CASH, await holdings(P.BankB, P.CashIssuer)); return {}; }, moves: [BONDS, CASH] },
  "sells everything": { a: BONDS, b: "small", play: () => full({}).then(() => ({})), moves: [BONDS, CASH] },
  "holds its bonds in five pieces": { a: "small", b: "small", pieces: 5, play: () => full({}).then(() => ({})), moves: [BONDS, CASH] },
  "sells 1 bond": { a: "small", b: "small", play: () => full({ bonds: 1e6, cash: 100e6 }).then(() => ({})), moves: [1e6, 100e6] },
  "sells 4,000 bonds": { a: "large", b: "large", play: () => full({ bonds: 4000e6, cash: 400000e6 }).then(() => ({})), moves: [4000e6, 400000e6] },
  "buys instead of sells": { a: "small", b: "small", swapped: true, play: () => full({ seller: P.BankB, buyer: P.BankA }).then(() => ({})), moves: [CASH, BONDS] },
  "takes the bonds back": { a: "small", b: "small", async play() { const d = await deal({}); await d.setAside(P.BankA); await d.takeBack(P.BankA); await d.setAside(P.BankB); const r = await refused(() => d.settle(v1 ? 1 : 2)); await d.takeBack(P.BankB); return { "the venue tries to settle after Bank A took its bonds back": r }; }, moves: [0, 0] },
  "deadline passes": { a: "small", b: "small", async play() { const d = await deal({ until: [15, 16] }); await d.setAside(P.BankA); await d.setAside(P.BankB); await wait(17000); const r = await refused(() => d.settle(v1 ? 2 : 4)); await d.takeBack(P.BankA); await d.takeBack(P.BankB); return { "the venue tries to settle after the deadline": r }; }, moves: [0, 0] },
  "Bank B is short of cash": { a: "small", b: "short", async play() {
    const d = await deal({}); await d.setAside(P.BankA); await wait(600);
    const at = await C.end("bankA"), av = await C.end("venue");
    const own = await refused(() => d.setAside(P.BankB)); await wait(1500);
    const toA = (await C.updates("bankA", at, await C.end("bankA"))).length, toVenue = (await C.updates("venue", av, await C.end("venue"))).length;
    const r = await refused(() => d.settle(1)); await d.takeBack(P.BankA); await d.takeBack(P.BankB);
    return { "Bank B tries to set aside 1,000 in cash": own, "transactions Bank A's node got from that try": toA, "transactions the venue's node got from that try": toVenue, "the venue tries to settle with Bank A's side alone": r }; }, moves: [0, 0] },
  "price changes": { a: "small", b: "small", async play() {
    const d = await deal({}); d.shown.push(900e6); await d.setAside(P.BankA); await d.setAside(P.BankB, 900e6);
    const r = await refused(() => d.settle(v1 ? 2 : 4)); await d.takeBack(P.BankA); await d.takeBack(P.BankB);
    await full({ cash: 900e6 });
    return { "the venue tries to settle when Bank B set aside 900 for a price of 1,000": r, "the venue tries the old terms after the new trade": await refused(() => d.settle(0)) }; }, moves: [BONDS, 900e6] },
};

const NODES = Object.keys(C.NODES);
const book = record(NET, NODES);
const start = Object.fromEntries(await Promise.all(NODES.map(async (n) => [n, await C.end(n)])));
for (const [name, s] of Object.entries(S)) for (let rep = 1; rep <= REPEATS && (!only || only.includes(name)); rep++) {
  const [aAdmin, bAdmin] = s.swapped ? [P.CashIssuer, P.BondIssuer] : [P.BondIssuer, P.CashIssuer];
  const before = { a: balance(s.a, s.swapped ? "cash" : "bonds"), b: balance(s.b, s.swapped ? "bonds" : "cash") }, pieces = s.pieces && parts(before.a, s.pieces);
  for (const [who, admin, amount] of [[P.BankA, aAdmin, before.a], [P.BankB, bAdmin, before.b]]) {
    for (const x of [P.BondIssuer, P.CashIssuer]) { const h = await holdings(who, x); if (h.length) await pay(who, x, x, h.reduce((t, c) => t + micro(c), 0), h); }
    for (const piece of who === P.BankA && pieces ? pieces : [amount]) await hand(who, admin, piece);
  }
  const from = Object.fromEntries(await Promise.all(NODES.map(async (n) => [n, await C.end(n)])));
  const t0 = Date.now(), notes = await s.play();
  await wait(600);
  const after = { a: await total(P.BankA, aAdmin), b: await total(P.BankB, bAdmin) };
  const seen = {};
  for (const n of NODES) seen[n] = await C.updates(n, from[n], await C.end(n));
  book.add({ situation: name, repeat: rep, at: new Date(t0).toISOString(), before, pieces, after, expected: left(before, s.moves), moves: s.moves, notes }, { readers: seen });
}
book.close(Object.fromEntries(await Promise.all(NODES.map(async (n) => [n, await C.updates(n, start[n], await C.end(n))]))));
