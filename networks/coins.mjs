// Hidden coins for the other networks: same idea and same ranges as src/coins.mjs, with a seed of their own.
// COIN_SECRET is a random value that only the machine holds until the guesses are saved.
import { createHash, createHmac } from "node:crypto";
export const sha256 = (d) => createHash("sha256").update(d).digest("hex");
const secret = () => { if (!process.env.COIN_SECRET) throw new Error("COIN_SECRET is missing"); return Buffer.from(process.env.COIN_SECRET.trim(), "hex"); };
export const seedHash = () => sha256(secret());
const draw = (net, round, bank) => createHmac("sha256", secret()).update(`${net}/${round}/${bank}`).digest();
export const coin = (net, round, bank) => (draw(net, round, bank)[0] & 1 ? "large" : "small");
const RANGE = { A: { small: [40, 60], large: [4000, 6000] }, B: { small: [4000, 6000], large: [400000, 600000] } };
export function target(net, round, bank) { // in cents, so the arithmetic stays exact
  const [low, high] = RANGE[bank][coin(net, round, bank)];
  return low * 100 + (draw(net, round, bank).readUInt32BE(4) % ((high - low) * 100)) + 1;
}
export const dec = (cents) => `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
export const PRACTICE = Array.from({ length: 20 }, (_, i) => i + 1); // more practice than on Rayls, so the reader gets a better chance
export const SCORED = Array.from({ length: 20 }, (_, i) => i + 21);
export const BONDS = 1000, CASH = 100000; // every trade: 10 bonds for 1,000 in cash
