// Before the scored run: one hash on the Rayls testnet that covers the plan and the scripts.
import fs from "node:fs";
import { createHash } from "node:crypto";
import { JsonRpcProvider, Wallet } from "ethers";

const sha256 = (d) => createHash("sha256").update(d).digest("hex");
const FILES = ["PLAN-ADDENDUM-7.md", ...fs.readdirSync("stress-networks").sort().map((f) => `stress-networks/${f}`), "networks/canton/api.mjs"];
const manifest = FILES.map((f) => `${sha256(fs.readFileSync(f))}  ${f}`), hash = sha256(manifest.join("\n") + "\n");
const p = new JsonRpcProvider("https://testnet-rpc.rayls.com", undefined, { staticNetwork: true });
const w = new Wallet(process.env.TESTNET_SENDER_KEY.trim().replace(/^(0x)?/, "0x"), p);
const tx = await w.sendTransaction({ to: w.address, value: 0, data: `0x${hash}` }), r = await tx.wait();
const at = new Date((await p.getBlock(r.blockNumber)).timestamp * 1000).toISOString().replace(".000Z", "Z");
fs.writeFileSync(`${process.env.DATA}/anchor.json`, JSON.stringify({ manifest, manifestSha256: hash, tx: tx.hash, block: r.blockNumber, at }, null, 2) + "\n");
console.log("plan and scripts locked:", tx.hash, at);
