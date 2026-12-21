// Steps the counted rounds don't need. Kept apart so src/bank.mjs stays exactly as anchored.
import { hkdfSync } from "node:crypto";
import { getBytes } from "ethers";
import { inApp } from "./bank.mjs";

// Changes the terms of an offer this bank made and nobody has accepted yet.
export const edit = (b, o, { to, give, giveAmount, get, getAmount, deadline }) =>
  inApp(
    b,
    async ({ c, who, cap, chainId }, a) => {
      c.tokens(chainId, [a.give, a.get]);
      return c.execute(c.prepareOffer, who, { ...a.terms, give: a.give, get: a.get, editing: a.o }, cap);
    },
    { o, give, get, terms: { to, giveAmount, getAmount, deadline } },
  );

// The read-only view key of a test bank, rebuilt the way the app does it: wallet signature, HKDF, then the app's own key derivation.
export async function viewKey(b) {
  const signature = b.seen[0].signature;
  const root = hkdfSync("sha256", getBytes(signature), new Uint8Array(), "enygma-wallet-account-v1", 32);
  return inApp(
    b,
    async ({ c }, a) => {
      const bytes = Uint8Array.from(a.root.match(/../g), (x) => parseInt(x, 16));
      const k = window.enygmaCrypto.deriveKeys(bytes);
      if (k.error) throw new Error(k.error);
      const mine = c.keyring.getPublicKeys();
      if (String(k.viewPk) !== String(mine.view)) throw new Error("not this account's view key");
      return { viewKey: k.viewSk, viewPublicKey: k.viewPk, spendPublicKey: k.spendPk };
    },
    { root: Buffer.from(root).toString("hex") },
  );
}
