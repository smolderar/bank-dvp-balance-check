// Before the first round: one hash on the Rayls testnet that covers the plan, the scripts and the hidden coins.
import fs from "node:fs";
import { JsonRpcProvider, Wallet } from "ethers";
import { seedHash, sha256 } from "./coins.mjs";

export const FILES = ["PLAN-ADDENDUM-6.md", ...fs.readdirSync("networks", { recursive: true }).filter((f) => !/node_modules|abis|package-lock/.test(f) && fs.statSync(`networks/${f}`).isFile()).map((f) => `networks/${f}`).sort()];
export const manifest = () => FILES.map((f) => `${sha256(fs.readFileSync(f))}  ${f}`);
if (process.argv[1].endsWith("anchor.mjs")) {
  const lines = [...manifest(), `${seedHash()}  the hidden random number (32 bytes)`];
  const text = lines.join("\n") + "\n";
  const p = new JsonRpcProvider("https://testnet-rpc.rayls.com", undefined, { staticNetwork: true });
  const w = new Wallet(process.env.TESTNET_SENDER_KEY.trim().replace(/^(0x)?/, "0x"), p);
  const tx = await w.sendTransaction({ to: w.address, value: 0, data: `0x${sha256(text)}` });
  const r = await tx.wait();
  const at = new Date((await p.getBlock(r.blockNumber)).timestamp * 1000).toISOString().replace(".000Z", "Z");
  fs.mkdirSync("data/networks", { recursive: true });
  fs.writeFileSync("data/networks/anchor.json", JSON.stringify({ manifest: lines, manifestSha256: sha256(text), tx: tx.hash, block: r.blockNumber, at }, null, 2) + "\n");
  console.log(tx.hash, at);
}
