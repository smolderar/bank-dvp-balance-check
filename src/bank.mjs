// Opens the Enygma testnet app in a headless browser as one test bank and runs the app's own client from there.
// Testnet only: the wallet below refuses any other chain.
import { chromium } from "playwright";
import { Contract, JsonRpcProvider, TypedDataEncoder, Wallet, concat, getBytes, keccak256, toBeHex, toUtf8Bytes } from "ethers";

export const APP = "https://enygma-testnet.rayls.com/";
export const RPC = "https://testnet-rpc.rayls.com";
export const CHAIN_ID = 7295799;
export const provider = new JsonRpcProvider(RPC, CHAIN_ID, { staticNetwork: true });

const master = () => {
  const key = (process.env.TESTNET_SENDER_KEY || "").trim();
  if (!key) throw new Error("TESTNET_SENDER_KEY is not set");
  return key.startsWith("0x") ? key : `0x${key}`;
};

export const funder = () => new Wallet(master(), provider);

// Every test bank has its own key, derived from the one testnet-only key in the repository secret.
export const bankWallet = (name) =>
  new Wallet(keccak256(concat([getBytes(master()), toUtf8Bytes(`bank-dvp-balance-check/${name}`)])), provider);

async function walletRpc(wallet, seen, { method, params = [] }) {
  switch (method) {
    case "eth_requestAccounts":
    case "eth_accounts":
      return [wallet.address];
    case "eth_chainId":
      return toBeHex(CHAIN_ID).replace(/^0x0+/, "0x");
    case "net_version":
      return String(CHAIN_ID);
    case "wallet_requestPermissions":
      return [{ parentCapability: "eth_accounts", caveats: [{ type: "restrictReturnedAccounts", value: [wallet.address] }] }];
    case "wallet_switchEthereumChain":
    case "wallet_addEthereumChain":
    case "wallet_revokePermissions":
      return null;
    case "personal_sign": {
      const signature = await wallet.signMessage(getBytes(params[0]));
      seen.push({ message: params[0], signature });
      return signature;
    }
    case "eth_signTypedData_v4": {
      const typed = typeof params[1] === "string" ? JSON.parse(params[1]) : params[1];
      if (typed.domain?.chainId !== undefined && Number(typed.domain.chainId) !== CHAIN_ID)
        throw new Error("refused: not the Rayls testnet");
      const { EIP712Domain, ...types } = typed.types;
      const domain = TypedDataEncoder.hashStruct("EIP712Domain", { EIP712Domain }, typed.domain);
      const message = TypedDataEncoder.hashStruct(typed.primaryType, types, typed.message);
      return wallet.signingKey.sign(keccak256(concat(["0x1901", domain, message]))).serialized;
    }
    case "eth_sendTransaction": {
      const { to, data, value } = params[0];
      const tx = await wallet.sendTransaction({ to, data, value: value ?? 0, chainId: CHAIN_ID });
      return tx.hash;
    }
    default:
      return provider.send(method, params);
  }
}

export const launch = () => chromium.launch({ args: ["--disable-dev-shm-usage"] });

export async function openBank(browser, name) {
  const wallet = bankWallet(name);
  const seen = [];
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  await page.exposeFunction("__walletRpc", async (text) => {
    try {
      return JSON.stringify({ result: await walletRpc(wallet, seen, JSON.parse(text)) });
    } catch (e) {
      return JSON.stringify({ error: { message: e.shortMessage || e.message, code: e.code === "ACTION_REJECTED" ? 4001 : -32000 } });
    }
  });
  await page.addInitScript(() => {
    window.ethereum = {
      request: async (r) => {
        const out = JSON.parse(await window.__walletRpc(JSON.stringify(r)));
        if (out.error) throw Object.assign(new Error(out.error.message), { code: out.error.code });
        return out.result;
      },
      on() {},
      removeListener() {},
    };
  });
  await page.goto(APP, { waitUntil: "load" });
  await until("the app's client", () => page.evaluate(findClient), 90);
  await page.evaluate(async (chainId) => {
    const config = window.__cfg;
    const connector = config.connectors.find((c) => c.type === "injected");
    const { accounts } = await connector.connect({ chainId });
    config.setState((s) => ({
      ...s,
      chainId,
      connections: new Map(s.connections).set(connector.uid, { accounts, chainId, connector }),
      current: connector.uid,
      status: "connected",
    }));
    await window.__c.keyring.unlock("wallet");
    if (window.__c.keyring.getStatus() !== "unlocked") throw new Error(`keyring is ${window.__c.keyring.getStatus()}`);
  }, CHAIN_ID);
  return { name, wallet, address: wallet.address, page, context, seen };
}

// Runs in the page: the app keeps its client and its wallet config in React context.
function findClient() {
  if (window.__c && window.__cfg) return true;
  const root = [...document.querySelectorAll("*")].find((e) => Object.keys(e).some((k) => k.startsWith("__reactContainer")));
  if (!root) return false;
  const start = root[Object.keys(root).find((k) => k.startsWith("__reactContainer"))];
  const stack = [start.stateNode?.current || start];
  while (stack.length) {
    const f = stack.pop();
    const v = f.memoizedProps?.value;
    if (v && typeof v === "object") {
      if (v.dvpOffers && v.keyring) window.__c = v;
      if (v.connectors && v.state && v.chains) window.__cfg = v;
    }
    if (f.sibling) stack.push(f.sibling);
    if (f.child) stack.push(f.child);
  }
  return !!(window.__c && window.__cfg);
}

// Calls one function in the page with the app's client. Big integers travel as "123n" strings.
export async function inApp(bank, fn, args = {}) {
  const text = JSON.stringify(args, (k, v) => (typeof v === "bigint" ? `${v}n` : v));
  const out = await bank.page.evaluate(`(async () => {
    const revive = (k, v) => (typeof v === "string" && /^-?\\d+n$/.test(v) ? BigInt(v.slice(0, -1)) : v);
    const hex = (u) => "0x" + [...u].map((b) => b.toString(16).padStart(2, "0")).join("");
    const flat = (k, v) => (typeof v === "bigint" ? v + "n" : v instanceof Uint8Array ? hex(v) : v);
    const steps = [], hashes = [];
    const [chainId, address] = [${CHAIN_ID}, "${bank.address}"];
    const onProgress = (p) => { steps.push(p.phase ? p.step + ":" + p.phase : p.step); if (p.hash) hashes.push(p.hash); };
    const ctx = { c: window.__c, chainId, address, cap: 10n ** 24n, who: { sender: { chainId, address }, onProgress } };
    try {
      const result = await (${fn.toString()})(ctx, JSON.parse(${JSON.stringify(text)}, revive));
      return JSON.stringify({ result, steps, hashes }, flat);
    } catch (e) {
      return JSON.stringify({ error: e.name + ": " + e.message, cause: e.cause ? String(e.cause.message || e.cause) : undefined, steps }, flat);
    }
  })()`);
  const o = JSON.parse(out, (k, v) => (typeof v === "string" && /^-?\d+n$/.test(v) ? BigInt(v.slice(0, -1)) : v));
  if (o.error) throw Object.assign(new Error(`${bank.name}: ${o.error}${o.cause ? ` (${o.cause})` : ""}`), { steps: o.steps });
  if (o.hashes.length && o.result && typeof o.result === "object") o.result.hashes = o.hashes;
  return o.result;
}

const ERC20 = ["function balanceOf(address) view returns (uint256)", "function transfer(address,uint256) returns (bool)", "function approve(address,uint256) returns (bool)"];
export const erc20 = (address, signer = provider) => new Contract(address, ERC20, signer);
export const RLS = "0x07e17E17e17E17e17e17e17E17E17E17E17e17EA";

export const E18 = 10n ** 18n;
export const units = (n) => BigInt(n) * E18;
export const show = (v) => (typeof v === "bigint" ? `${v / E18}.${String((v % E18) + E18).slice(1, 5)}` : String(v));
export const json = (o) => JSON.stringify(o, (k, v) => (typeof v === "bigint" ? v.toString() : v), 2);
export const iso = () => new Date().toISOString().replace(/\.\d+Z$/, "Z");
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- what a bank can do, through the app's client ----

export const faucet = (b, kind, to = b.address) => inApp(b, async ({ c, chainId }, a) => c.testFaucet.request(chainId, a.to, a.kind), { kind, to });
export const faucetStatus = (b) => inApp(b, async ({ c, chainId, address }) => c.testFaucet.offers(chainId, address));

export const holdings = (b, tokens = []) =>
  inApp(
    b,
    async ({ c, chainId, address }, a) => {
      c.tokens(chainId, a.tokens);
      const h = await c.holdings(chainId, address, undefined, a.tokens);
      return {
        balances: h.balances,
        notes: h.notes.filter((n) => !n.spent && n.amount > 0n).map((n) => ({ token: n.token, amount: n.amount, locked: !!n.locked, commitment: n.commitment, hash: n.hash })),
      };
    },
    { tokens },
  );

export const register = (b, username) =>
  inApp(b, async ({ c, who, cap }, a) => c.execute(c.prepareRegistration, who, { username: a.username }, cap), { username });

export const gasFor = (b, action) => inApp(b, async ({ c, chainId }, a) => c.actionGas(chainId, a.action), { action });

export const isRegistered = (b) => inApp(b, async ({ c, chainId, address }) => !!(await c.recipientKeys(chainId, address)));

export const createToken = (b, spec) =>
  inApp(
    b,
    async ({ c, who, cap, chainId, address }, a) => {
      const r = await c.execute(c.prepareCreateToken, who, { ...a.spec, holder: address, gasFrom: "public" }, cap);
      const token = await c.createdToken(chainId, r.hash);
      return { hash: r.hash, token: await c.describeToken(chainId, token) };
    },
    { spec },
  );

export const shield = (b, token, amount, gasFrom = "shielded") =>
  inApp(
    b,
    async ({ c, who, cap, chainId }, a) => {
      if (a.token.symbol !== "RLS") c.tokens(chainId, [a.token]);
      return c.execute(c.prepareShield, who, { token: a.token.symbol, amount: a.amount, gasFrom: a.gasFrom }, cap);
    },
    { token, amount, gasFrom },
  );

export const sendPrivately = (b, token, to, amount) =>
  inApp(
    b,
    async ({ c, who, cap, chainId }, a) => {
      if (a.token.symbol !== "RLS") c.tokens(chainId, [a.token]);
      return c.executeSend(who, { token: a.token.symbol, recipient: a.to, amount: a.amount }, cap);
    },
    { token, to, amount },
  );

// Moves the public test RLS a bank holds into its shielded balance, which pays for every private step.
export async function shieldRls(b) {
  const held = await erc20(RLS).balanceOf(b.address);
  const { fee } = await gasFor(b, "shield");
  const amount = ((held - (fee * 12n) / 10n) / E18) * E18;
  if (amount < 200n * E18) return undefined;
  return { amount, ...(await shield(b, { symbol: "RLS" }, amount, "public")) };
}

// Test USDr for ordinary public transactions. It comes from the app's faucet to the repository's own test wallet, which shares it out.
export async function publicGas(b) {
  if ((await provider.getBalance(b.address)) >= E18 / 5n) return undefined;
  const f = funder();
  if ((await provider.getBalance(f.address)) < (E18 * 12n) / 10n) {
    await faucet(b, "stable", f.address);
    await until("test USDr", async () => (await provider.getBalance(f.address)) >= (E18 * 12n) / 10n);
  }
  const tx = await f.sendTransaction({ to: b.address, value: E18 });
  await tx.wait();
  return tx;
}

// Same choice the app's DvP page makes: if no note is exactly the offered amount, split it off first.
export const offer = (b, { to, give, giveAmount, get, getAmount, deadline }) =>
  inApp(
    b,
    async ({ c, who, cap, chainId, address }, a) => {
      c.tokens(chainId, [a.give, a.get]);
      const h = await c.holdings(chainId, address, undefined, [a.give, a.get]);
      const fit = h.notes
        .filter((n) => n.token === a.give.symbol && !n.spent && !n.locked && n.amount >= a.giveAmount)
        .sort((x, y) => (x.amount < y.amount ? -1 : 1))[0];
      if (!fit) throw new Error("no note covers the offer");
      const args = { to: a.to, give: a.give, giveAmount: a.giveAmount, get: a.get, getAmount: a.getAmount, deadline: a.deadline };
      return fit.amount === a.giveAmount
        ? { split: false, ...(await c.execute(c.prepareOffer, who, args, cap)) }
        : { split: true, ...(await c.executeAfterSplit(c.prepareOffer, who, args, cap, a.giveAmount, a.give)) };
    },
    { to, give, giveAmount, get, getAmount, deadline },
  );

export const offers = (b, tokens) =>
  inApp(
    b,
    async ({ c, chainId }, a) => {
      c.tokens(chainId, a.tokens);
      return c.dvpOffers(chainId, BigInt(Math.floor(Date.now() / 1000)));
    },
    { tokens },
  );

export const accept = (b, o, give, get) =>
  inApp(
    b,
    async ({ c, who, cap, chainId }, a) => {
      c.tokens(chainId, [a.give, a.get]);
      return c.execute(c.prepareAccept, who, { offer: a.o, give: a.give, get: a.get, now: BigInt(Math.floor(Date.now() / 1000)) }, cap);
    },
    { o, give, get },
  );

export const reclaim = (b, o, token) =>
  inApp(
    b,
    async ({ c, who, cap, chainId }, a) => {
      c.tokens(chainId, [a.token]);
      return c.execute(c.prepareReclaim, who, { offer: a.o, token: a.token, now: BigInt(Math.floor(Date.now() / 1000)) }, cap);
    },
    { o, token },
  );

// Tries this bank's own key on sealed messages. Each answer is what the message says, or null when the key does not open it.
export const openSealed = (b, messages) =>
  inApp(
    b,
    async ({ c }, a) => {
      const bytes = (h) => Uint8Array.from(h.slice(2).match(/../g) || [], (x) => parseInt(x, 16));
      return c.keyring.openSealed(a.messages.map((m) => ({ capsule: bytes(m.capsule), encNote: bytes(m.encNote) })));
    },
    { messages },
  );

// Two relayed steps in a row can read the same account nonce (InvalidNonce, 0x1d8af046). Nothing was sent then, so wait and ask again.
export async function again(run, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      return await run();
    } catch (e) {
      if (i === tries || !/0x1d8af046|InvalidNonce/.test(e.message)) throw e;
      await sleep(6000);
    }
  }
}

export async function until(what, check, seconds = 120) {
  const end = Date.now() + seconds * 1000;
  for (;;) {
    const v = await check();
    if (v) return v;
    if (Date.now() > end) throw new Error(`timed out: ${what}`);
    await sleep(3000);
  }
}

// Token records are stored as JSON; the app's client wants its numbers back as big integers.
export const asToken = (t) => ({ ...t, stablecoin: false, gasToken: false, publicRemainder: BigInt(t.publicRemainder ?? 0) });
