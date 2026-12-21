// Reads transactions back from the public chain: sizes, gas, logs and the sealed messages inside them.
import { Interface } from "ethers";
import { provider } from "./bank.mjs";

export const DVP = "0x6980b68Ba0e43636dEcA7335360A8c2915acdd40";
const EVENTS = new Interface([
  "event EncryptedNote(uint256 indexed vaultId, uint256 indexed commitment, bytes ciphertextI, bytes ciphertextII)",
  "event Commitment(uint256 indexed vaultId, uint256 indexed commitment)",
  "event Nullifier(uint256 indexed vaultId, uint256 indexed treeNumber, uint256 indexed nullifier)",
  "event CoinLocked(uint256 indexed vaultId, uint256 indexed treeNumber, uint256 indexed nullifier)",
  "event Offered(uint256 indexed commitB, uint256 commitA, uint256 deadline, bytes termsCapsule, bytes termsNote, bytes keysCapsule, bytes keysNote)",
  "event Settled(uint256 indexed commitB)",
  "event Reclaimed(uint256 indexed commitB)",
  "event Edited(uint256 indexed commitB)",
  "event Transfer(address indexed from, address indexed to, uint256 value)",
]);

export async function readTx(hash) {
  const [tx, receipt] = await Promise.all([provider.getTransaction(hash), provider.getTransactionReceipt(hash)]);
  const block = await provider.getBlock(receipt.blockNumber);
  const logs = receipt.logs.map((l) => {
    let e = null;
    try {
      e = EVENTS.parseLog(l);
    } catch {}
    return { address: l.address, topic0: l.topics[0], topics: l.topics.length, bytes: (l.data.length - 2) / 2, name: e?.name ?? null, args: e?.args ?? null };
  });
  const data = tx.data.slice(2).match(/../g) || [];
  const count = (n) => logs.filter((l) => l.name === n).length;
  return {
    hash,
    block: receipt.blockNumber,
    time: block.timestamp,
    from: tx.from,
    to: tx.to,
    status: receipt.status,
    logs,
    // Everything measurable about the transaction from outside.
    record: {
      gasUsed: Number(receipt.gasUsed),
      gasLimit: Number(tx.gasLimit),
      callDataBytes: data.length,
      callDataNonZeroBytes: data.filter((b) => b !== "00").length,
      logs: logs.length,
      logBytes: logs.reduce((n, l) => n + l.bytes, 0),
      notes: count("EncryptedNote"),
      nullifiers: count("Nullifier"),
      commitments: count("Commitment"),
      locked: count("CoinLocked"),
      tokenTransfers: count("Transfer"),
      transferred: logs.filter((l) => l.name === "Transfer").reduce((n, l) => n + Number(l.args.value) / 1e18, 0),
    },
  };
}

// The sealed messages in one transaction, in the order the chain stores them.
export function sealedMessages(tx, where) {
  const out = [];
  let n = 0;
  for (const l of tx.logs) {
    if (l.name === "EncryptedNote") out.push({ id: `${where}.note${++n}`, commitment: l.args.commitment.toString(), capsule: l.args.ciphertextI, encNote: l.args.ciphertextII });
    if (l.name === "Offered") {
      out.push({ id: `${where}.terms`, capsule: l.args.termsCapsule, encNote: l.args.termsNote });
      out.push({ id: `${where}.keys`, capsule: l.args.keysCapsule, encNote: l.args.keysNote });
    }
  }
  return out;
}
