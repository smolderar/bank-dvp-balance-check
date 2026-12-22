// Keeps the test accounts in test RLS: asks the app's faucet, and shares what is there. The same steps src/rounds2.mjs uses.
import * as B from "./bank.mjs";

const fuel = async (b) => Number((await B.holdings(b)).balances.RLS / B.E18);
// Returns true when every account in NEED holds enough test RLS for the next steps.
export async function refuel(banks, NEED, note) {
  const low = [];
  for (const [id, need] of Object.entries(NEED)) if ((await fuel(banks[id])) < need) low.push(id);
  if (!low.length) return true;
  const f = B.funder();
  for (const [name, address] of [...Object.values(banks).map((b) => [b.name, b.address]), ["test wallet", f.address]]) {
    try {
      note(`${name}: test RLS from the faucet`, await B.faucet(banks.treasury, "rls", address));
    } catch {} // not yet: the faucet gives once in a while per account
  }
  await B.sleep(5000);
  const spare = await B.erc20(B.RLS).balanceOf(f.address);
  if (spare > 100n * B.E18) {
    const poorest = (await Promise.all(low.map(async (id) => [id, await fuel(banks[id])]))).sort((x, y) => x[1] - y[1])[0][0];
    await (await B.erc20(B.RLS, f).transfer(banks[poorest].address, spare)).wait();
  }
  for (const b of Object.values(banks)) await B.again(() => B.shieldRls(b));
  await B.sleep(5000);
  for (const id of low) {
    if ((await fuel(banks[id])) >= NEED[id]) continue;
    const others = [];
    for (const g of ["outsider", "treasury", "bank-b", "bank-a"]) if (g !== id) others.push([g, (await fuel(banks[g])) - (NEED[g] ?? 0) - 200]);
    const [g, extra] = others.sort((x, y) => y[1] - x[1])[0];
    if (extra < 700) return false;
    await B.sendPrivately(banks[g], { symbol: "RLS" }, banks[id].address, B.units(Math.min(1500, Math.floor(extra))));
    note(`${g}: sent gas money to ${id}`);
    await B.until("gas money", async () => (await fuel(banks[id])) >= NEED[id]);
  }
  return true;
}

// Waits for the faucet when there is too little left. It gives 2,500 test RLS per account every three hours.
export async function fuelUp(banks, NEED, reopen = async () => banks) {
  const note = (what, r) => console.log(B.iso(), what, r?.hash || "");
  for (let waits = 0; !(await refuel(banks, NEED, note)); waits++) {
    if (waits === 24) throw new Error("no test RLS after four hours");
    note("waiting for the faucet");
    await B.sleep(600000);
    banks = await reopen();
  }
  return banks;
}
