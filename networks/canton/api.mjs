// A thin client for the JSON API of a Canton node.
export const NODES = { bankA: 5013, bankB: 5023, bankC: 5033, venue: 5043, registry: 5053 };
let n = 0;
export async function call(node, path, body, method = body === undefined ? "GET" : "POST") {
  const r = await fetch(`http://127.0.0.1:${NODES[node]}${path}`, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text();
  if (!r.ok) throw new Error(`${node} ${path} ${r.status}: ${t.slice(0, 1500)}`);
  return t ? JSON.parse(t) : {};
}
export const end = async (node) => (await call(node, "/v2/state/ledger-end")).offset;
export async function party(node, hint) {
  return (await call(node, "/v2/parties", { partyIdHint: hint, identityProviderId: "", synchronizerId: "", userId: "" })).partyDetails.party;
}
const everything = (blob) => ({ filtersByParty: {}, filtersForAnyParty: { cumulative: [{ identifierFilter: { WildcardFilter: { value: { includeCreatedEventBlob: blob } } } }] }, verbose: true });
// Every transaction the node was given, with everything inside that it can read.
export async function updates(node, from, to) {
  const out = [];
  let begin = from;
  while (begin < to) {
    const page = await call(node, "/v2/updates?limit=200", { beginExclusive: begin, endInclusive: to, verbose: true, updateFormat: { includeTransactions: { eventFormat: everything(true), transactionShape: "TRANSACTION_SHAPE_LEDGER_EFFECTS" } } });
    const tx = page.map((x) => x.update?.Transaction?.value).filter(Boolean);
    out.push(...tx);
    if (page.length < 200) break;
    begin = Math.max(...page.map((x) => Object.values(x.update)[0].value.offset));
  }
  return out;
}
export async function active(node, templateId, blob = false) {
  const rows = await call(node, "/v2/state/active-contracts", {
    activeAtOffset: await end(node),
    eventFormat: { filtersByParty: {}, filtersForAnyParty: { cumulative: [{ identifierFilter: { TemplateFilter: { value: { templateId, includeCreatedEventBlob: blob } } } }] }, verbose: true },
  });
  return rows.map((r) => r.contractEntry?.JsActiveContract).filter(Boolean).map((c) => ({ ...c.createdEvent, synchronizerId: c.synchronizerId }));
}
export const disclose = (c) => ({ templateId: c.templateId, contractId: c.contractId, createdEventBlob: c.createdEventBlob, synchronizerId: c.synchronizerId });
// A contract made on one node takes a moment to reach the next one, so "not found" is tried again for a while.
export async function submit(...args) {
  for (let i = 0; ; i++) {
    try { return await once(...args); } catch (e) {
      if (i > 40 || !/CONTRACT_NOT_FOUND|LOCAL_VERDICT_LOCKED/.test(e.message)) throw e;
      await new Promise((r) => setTimeout(r, 250));
    }
  }
}
async function once(node, actAs, commands, disclosedContracts = []) {
  const r = await call(node, "/v2/commands/submit-and-wait-for-transaction", {
    commands: { commands, commandId: `c${Date.now()}-${n++}`, userId: "ledger-api-user", actAs: [actAs].flat(), readAs: [], disclosedContracts },
    transactionFormat: { eventFormat: everything(false), transactionShape: "TRANSACTION_SHAPE_LEDGER_EFFECTS" },
  });
  return r.transaction;
}
export const create = (templateId, createArguments) => ({ CreateCommand: { templateId, createArguments } });
export const exercise = (templateId, contractId, choice, choiceArgument) => ({ ExerciseCommand: { templateId, contractId, choice, choiceArgument } });
export const created = (tx, name) => tx.events.map((e) => e.CreatedEvent).filter((e) => e && e.templateId.endsWith(name));
