// Pilot: one private and one public round with known balances, to learn the shape and the cost before the plan is fixed.
import fs from "node:fs";
import { Contract, ContractFactory } from "ethers";
import * as B from "./bank.mjs";
import { privateRound, publicRound } from "./round.mjs";

const setup = JSON.parse(fs.readFileSync("data/setup.json", "utf8"));
const tokens = Object.fromEntries(Object.entries(setup.tokens).map(([k, t]) => [k, B.asToken(t)]));
const out = { startedAt: B.iso(), steps: [] };
const log = (what, r = {}) => {
  out.steps.push({ at: B.iso(), what, ...(r.hash ? { tx: r.hash } : {}) });
  console.log(B.iso(), what, r.hash || "");
};
const browser = await B.launch();
let failed;
try {
  const banks = {};
  for (const id of ["bank-a", "bank-b", "treasury", "outsider"]) banks[id] = await B.openBank(browser, id);
  const rls = async () => Object.fromEntries(await Promise.all(Object.values(banks).map(async (b) => [b.name, B.show((await B.holdings(b)).balances.RLS ?? 0n)])));
  out.rlsBefore = await rls();
  const t0 = Date.now();
  out.private = await privateRound({ banks, tokens, targetA: B.units(47) + 31n * 10n ** 16n, targetB: B.units(5120) + 77n * 10n ** 16n, log });
  out.privateSeconds = Math.round((Date.now() - t0) / 1000);
  out.rlsAfter = await rls();

  const f = B.funder();
  const art = JSON.parse(fs.readFileSync("contracts/PublicDvp.json", "utf8"));
  for (const b of Object.values(banks)) if ((await B.provider.getBalance(b.address)) < B.E18 / 2n) await (await f.sendTransaction({ to: b.address, value: B.E18 })).wait();
  if (!setup.publicDvp) {
    const c = await new ContractFactory(art.abi, art.bytecode, f).deploy();
    await c.waitForDeployment();
    setup.publicDvp = await c.getAddress();
    log("public DvP contract deployed", { hash: c.deploymentTransaction().hash });
    const max = 2n ** 256n - 1n;
    await (await B.erc20(tokens.tBOND.address, banks["bank-a"].wallet).approve(setup.publicDvp, max)).wait();
    await (await B.erc20(tokens.tCASH.address, banks["bank-b"].wallet).approve(setup.publicDvp, max)).wait();
    fs.writeFileSync("data/setup.json", B.json(setup) + "\n");
  }
  const dvp = new Contract(setup.publicDvp, art.abi, B.provider);
  const t1 = Date.now();
  out.public = await publicRound({ banks, tokens, dvp, targetA: B.units(47) + 31n * 10n ** 16n, targetB: B.units(5120) + 77n * 10n ** 16n, log });
  out.publicSeconds = Math.round((Date.now() - t1) / 1000);
} catch (e) {
  failed = e;
  out.stopped = e.message;
  out.progress = e.steps;
  console.error(e);
}
fs.writeFileSync("data/pilot.json", B.json(out) + "\n");
await browser.close();
process.exit(failed ? 1 : 0);
