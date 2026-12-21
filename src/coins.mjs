// The hidden coin flips. One 32-byte seed decides every coin and every exact balance.
// Its SHA-256 is written on the testnet before the first counted round; the seed itself is published after the guesses.
import { createHash, createHmac } from "node:crypto";
import * as B from "./bank.mjs";

export const seed = () => createHmac("sha256", Buffer.from(process.env.TESTNET_SENDER_KEY.trim().replace(/^0x/, ""), "hex")).update("bank-dvp-balance-check/coins/v1").digest();
export const sha256 = (data) => createHash("sha256").update(data).digest("hex");

const draw = (s, round, side) => createHmac("sha256", s).update(`${round}/${side}`).digest();

// side: "A" = Bank A's bonds, "B" = Bank B's cash, "A-public" / "B-public" = the public baseline.
export const coin = (s, round, side) => (draw(s, round, side)[0] & 1 ? "large" : "small");

// Small is a few trades' worth, large is a few hundred. Two decimals, so a balance never equals the trade size.
const RANGE = { A: { small: [40, 60], large: [4000, 6000] }, B: { small: [4000, 6000], large: [400000, 600000] } };
export function target(s, round, side) {
  const [low, high] = RANGE[side[0]][coin(s, round, side)];
  const cents = low * 100 + (draw(s, round, side).readUInt32BE(4) % ((high - low) * 100)) + 1;
  return (BigInt(cents) * B.E18) / 100n;
}

export const PRACTICE = Array.from({ length: 8 }, (_, i) => i + 1); // rounds 1 to 8
export const SCORED = Array.from({ length: 20 }, (_, i) => i + 9); // rounds 9 to 28
