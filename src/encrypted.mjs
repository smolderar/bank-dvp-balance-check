// The same question on two live encrypted tokens: after a transfer, who may decrypt what? See PLAN-ADDENDUM-5.md.
// Read-only: it reads event logs and an access list on Ethereum, nothing is signed or sent.
//   node src/encrypted.mjs 1    first reading, writes data/encrypted-1.json
//   node src/encrypted.mjs 2    second reading, later and through another RPC provider
import fs from "node:fs";
import { Contract, Interface, JsonRpcProvider, ZeroAddress, getAddress, id } from "ethers";

const run = process.argv[2] ?? "1";
const PUBLIC = ["https://ethereum-rpc.publicnode.com", "https://eth.llamarpc.com", "https://eth.drpc.org", "https://rpc.mevblocker.io", "https://1rpc.io/eth", "https://eth.merkle.io"];
const RPCS = process.env.ETH_RPC ? [process.env.ETH_RPC] : run === "2" ? [...PUBLIC].reverse() : PUBLIC;
const TOKENS = { cUSDT: "0xAe0207C757Aa2B4019Ad96edD0092ddc63EF0c50", cUSDC: "0xe978F22157048E5DB8E5d07971376e86671672B2" }; // docs.zama.org/protocol/addresses/mainnet/apps
const ACCESS_LIST = "0xcA2E8f1F656CD25C01F05d0b243Ab1ecd4a8ffb6"; // @fhevm/solidity 0.13.4, config/ZamaConfig.sol
const [WANTED, BACK, STEP] = [100, 200_000, 5_000];

const token = new Interface(["function confidentialBalanceOf(address) view returns (bytes32)", "function symbol() view returns (string)"]);
const list = new Interface(["function persistAllowed(bytes32 handle, address account) view returns (bool)", "function isAllowedForDecryption(bytes32 handle) view returns (bool)"]);
const MULTICALL = ["function aggregate3((address target, bool allowFailure, bytes callData)[] calls) view returns ((bool success, bytes returnData)[])"];
// ERC-7984 has had two versions of this event; the second one adds a memo.
const TRANSFER = [id("ConfidentialTransfer(address,address,bytes32)"), id("ConfidentialTransfer(address,address,bytes32,bytes32)")];
const address = (topic) => getAddress(`0x${topic.slice(26)}`);

const again = async (what, tries = 5) => {
  for (let i = 1; ; i++)
    try {
      return await what();
    } catch (e) {
      if (i === tries) throw e;
      await new Promise((r) => setTimeout(r, 2000 * i));
    }
};
const ask = async (calls, block, tries) => {
  const out = [];
  for (let i = 0; i < calls.length; i += 200) {
    const part = calls.slice(i, i + 200).map(([target, abi, name, args]) => ({ target, allowFailure: false, callData: abi.encodeFunctionData(name, args) }));
    const got = await again(() => multicall.aggregate3(part, { blockTag: block }), tries);
    got.forEach((g, j) => out.push(calls[i + j][1].decodeFunctionResult(calls[i + j][2], g.returnData)[0]));
  }
  return out;
};

// Free endpoints limit what they answer, so take the first one that can read both logs and contracts.
let provider, multicall, RPC;
const refused = {};
for (const url of RPCS) {
  provider = new JsonRpcProvider(url, 1, { staticNetwork: true, batchMaxCount: 1 });
  multicall = new Contract("0xcA11bde05977b3631167028862bE2a173976CA11", MULTICALL, provider);
  try {
    const head = await provider.getBlockNumber();
    for (const back of [0, 60_000]) await provider.getLogs({ address: TOKENS.cUSDT, topics: [TRANSFER], fromBlock: head - back - STEP, toBlock: head - back - 5 });
    await ask([[TOKENS.cUSDT, token, "symbol", []]], head - 5, 1);
    RPC = url;
    break;
  } catch (e) {
    refused[new URL(url).host] = String(e.shortMessage ?? e.message ?? e).slice(0, 200);
  }
}
const save = (x) => fs.writeFileSync(`data/encrypted-${run}.json`, JSON.stringify(x, null, 1) + "\n");
if (!RPC) {
  save({ run: Number(run), stoppedAt: new Date().toISOString(), refused });
  process.exit(1);
}

const block = (await again(() => provider.getBlockNumber())) - 5;
const { timestamp } = await again(() => provider.getBlock(block));
const result = { run: Number(run), madeAt: new Date().toISOString(), block, blockTime: new Date(timestamp * 1000).toISOString(), rpc: RPC, accessList: ACCESS_LIST, tokens: {} };
if ((await again(() => provider.getCode(ACCESS_LIST, block))) === "0x") throw new Error("no contract at the access list address");

for (const [name, address_] of Object.entries(TOKENS)) {
  const [symbol] = await ask([[address_, token, "symbol", []]], block);
  if (symbol !== name) throw new Error(`expected ${name}, the token says ${symbol}`);

  // The latest transfers between two different holders. Mints, burns and moves by the token contract itself don't count.
  const transfers = [];
  let to = block;
  for (; transfers.length < WANTED && block - to < BACK; to -= STEP) {
    const logs = await again(() => provider.getLogs({ address: address_, topics: [TRANSFER], fromBlock: to - STEP + 1, toBlock: to }));
    for (const l of logs.reverse()) {
      const [sender, receiver] = [address(l.topics[1]), address(l.topics[2])];
      if ([sender, receiver].some((a) => a === ZeroAddress || a === getAddress(address_)) || sender === receiver) continue;
      if (transfers.length < WANTED) transfers.push({ tx: l.transactionHash, block: l.blockNumber, sender, receiver, amount: l.topics[3] && l.topics[0] === TRANSFER[0] ? l.topics[3] : l.data.slice(0, 66) });
    }
  }
  const balances = await ask(transfers.map((t) => [address_, token, "confidentialBalanceOf", [t.sender]]), block);
  const questions = [];
  transfers.forEach((t, i) => {
    t.balance = balances[i];
    // Somebody else who holds the token but isn't in this transfer.
    t.stranger = transfers.map((x) => x.receiver).find((a) => a !== t.sender && a !== t.receiver) ?? "0x000000000000000000000000000000000000dEaD";
    for (const [handle, who] of [[t.amount, t.receiver], [t.balance, t.receiver], [t.balance, t.sender], [t.amount, t.stranger], [t.balance, t.stranger]]) questions.push([ACCESS_LIST, list, "persistAllowed", [handle, who]]);
    questions.push([ACCESS_LIST, list, "isAllowedForDecryption", [t.balance]]);
  });
  const answers = await ask(questions, block);
  const NAMES = ["receiverMayDecryptAmount", "receiverMayDecryptSendersBalance", "senderMayDecryptOwnBalance", "strangerMayDecryptAmount", "strangerMayDecryptBalance", "everyoneMayDecryptBalance"];
  const rows = transfers.map((t, i) => ({ tx: t.tx, block: t.block, ...Object.fromEntries(NAMES.map((n, j) => [n, answers[i * NAMES.length + j]])) }));
  const codes = await Promise.all([...new Set(transfers.map((t) => t.receiver))].map((a) => again(() => provider.getCode(a, block))));
  result.tokens[name] = {
    address: address_,
    blocksRead: [to + 1, block],
    transfers: rows.length,
    senders: new Set(transfers.map((t) => t.sender)).size,
    receivers: codes.length,
    receiversThatAreContracts: codes.filter((c) => c !== "0x").length,
    yes: Object.fromEntries(NAMES.map((n) => [n, rows.filter((r) => r[n]).length])),
    rows,
  };
  console.log(name, JSON.stringify({ ...result.tokens[name], rows: undefined }, null, 1));
}
save(result);
