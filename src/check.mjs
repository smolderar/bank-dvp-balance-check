// Re-derives every result. No secret needed.
//   node src/check.mjs offline   only the files in this repo
//   node src/check.mjs           also reads every transaction again from the chain and opens the messages with the published keys
import fs from "node:fs";
import { execSync } from "node:child_process";
import { PRACTICE, SCORED, coin, sha256, target } from "./coins.mjs";
import { load, play } from "./guess.mjs";
import { everyClue } from "./everyclue.mjs";
import { PLANTS, playPlanted } from "./plants.mjs";
import { together } from "./together.mjs";

const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const online = process.argv[2] !== "offline";
const results = [];
const check = (what, ok, detail) => {
  results.push({ what, ok: !!ok, ...(detail === undefined ? {} : { detail }) });
  console.log(ok ? "ok  " : "FAIL", what, detail ?? "");
};
const all = [...PRACTICE, ...SCORED];
const anchor = read("data/anchor.json");
const reveal = read("data/reveal.json");
const guesses = read("data/guesses.json");
const rounds = Object.fromEntries(all.map((i) => [i, load(i)]));
const s = Buffer.from(reveal.seed, "hex");

const lines = anchor.manifest.map((l) => l.split(/\s{2}/));
check("the plan and scripts still match the anchored hashes", lines.filter(([, f]) => fs.existsSync(f)).every(([h, f]) => sha256(fs.readFileSync(f)) === h), `${lines.length - 1} files`);
check("the anchored hash covers that list", sha256(anchor.manifest.join("\n") + "\n") === anchor.manifestSha256);
check("the revealed seed is the anchored one", lines.some(([h, f]) => f.includes("seed") && h === sha256(s)));

const num = (v) => Number(v / 10n ** 16n) / 100;
check(
  "every coin and balance follows from the seed",
  all.every((i) => ["A", "B", "A-public", "B-public"].every((x) => reveal.coins[i][x].coin === coin(s, i, x) && reveal.coins[i][x].balance === num(target(s, i, x)))),
  `${all.length * 4} coins`,
);
const B_OPENS = /^(offer\.note1|offer\.terms|offer\.keys|accept\.note\d+)$/;
const messages = all.flatMap((i) => rounds[i].private.messages);
check("Bank B's key opened only its own messages", messages.every((m) => m.opensFor.bankB === B_OPENS.test(m.id)), `${messages.length} messages in ${all.length} rounds`);
check("Bank A's key opened only its own messages", messages.every((m) => m.opensFor.bankA === !B_OPENS.test(m.id)));
check("Bank C's key opened none", messages.every((m) => !m.opensFor.outsider));
check(
  "in every offer Bank B read the same three things: 10 tBOND, 1,000 tCASH, a key to pay to",
  all.every((i) => {
    const r = rounds[i].private.bankBReads;
    return r.length === 3 && r[0].token === "tBOND" && r[0].amount === 10 && r[1].token === "tCASH" && r[1].amount === 1000 && r[2].payTo;
  }),
);
const size = (step) => [...new Set(all.map((i) => rounds[i].private.txs[step].callDataBytes))];
check("each step of the private trade has the same size in every round", ["split", "offer", "accept"].every((x) => size(x).length === 1), ["split", "offer", "accept"].map((x) => `${x} ${size(x).join("/")} bytes`).join(", "));
check("none of the test addresses is in the public data of the private trades", all.every((i) => !rounds[i].private.addressInPublicData));
check("Bank C never saw an offer", all.every((i) => !rounds[i].private.offerVisibleToOutsider));
check("both balances moved by exactly the trade", all.every((i) => rounds[i].balancesMatchThePlan));
check("the public trades show the exact balance left", all.every((i) => Math.abs(rounds[i].public.bankABonds - (reveal.coins[i]["A-public"].balance - 10)) < 1e-6 && Math.abs(rounds[i].public.bankBCash - (reveal.coins[i]["B-public"].balance - 1000)) < 1e-6));

for (const kind of ["private", "public"])
  for (const about of ["A", "B"]) {
    const side = kind === "public" ? `${about}-public` : about;
    const key = `${kind} trades, balance of Bank ${about}`;
    const again = play(rounds, about, kind, (i) => coin(s, i, side));
    const right = SCORED.filter((i) => again.guesses[i] === coin(s, i, side)).length;
    check(`${key}: same guesses, same score`, JSON.stringify(again.guesses) === JSON.stringify(guesses[key].guesses) && right === reveal.scores[key].right, `${right} of ${SCORED.length}`);
  }
for (const [name, plant] of Object.entries(PLANTS))
  for (const about of ["A", "B"]) {
    const p = playPlanted(rounds, about, (i) => coin(s, i, about), plant);
    const key = `${name}, balance of Bank ${about}`;
    check(`planted clue: ${key}`, JSON.stringify(p) === JSON.stringify(reveal.planted[key]), `guessing ${p.guessing.right} of ${p.guessing.of}, best clue over all rounds ${p.everyClue.right} of ${p.everyClue.of}, luck ${p.everyClue.luckDoesAsWell}`);
  }
for (const about of ["A", "B"]) {
  const e = everyClue(rounds, about, (i) => coin(s, i, about));
  check(`second look, balance of Bank ${about}: same result`, JSON.stringify(e) === JSON.stringify(reveal.secondLook[`balance of Bank ${about}`]), `best clue "${e.bestClue}" ${e.right} of ${e.of}, luck does as well ${Math.round(e.luckDoesAsWell * 1000) / 10}% of the time`);
}
if (fs.existsSync("data/together.json")) {
  const saved = read("data/together.json").results;
  for (const kind of ["private", "public"])
    for (const x of ["A", "B"]) {
      const key = `${kind} trades, balance of Bank ${x}`;
      const t = together(rounds, x, kind, (i) => coin(s, i, kind === "public" ? `${x}-public` : x));
      check(`all clues together, ${key}: same result`, JSON.stringify(t) === JSON.stringify(saved[key]), `${t.right} of ${t.of}, luck does as well ${Math.round(t.luckDoesAsWell * 1000) / 10}% of the time`);
    }
}
if (fs.existsSync("data/match.json")) {
  const m = read("data/match.json");
  check("trying every amount: the formula is right and the control finds the cash Bank B paid", m.formulaRebuildsBankBsOwnNote && m.control.found.some((h) => h.amount === 1000));
  check("trying every amount: Bank B's salts never match one of Bank A's bond notes", m.bankBTries.every((t) => t.found.length === 0) && !m.balanceFoundByBankB, `${m.triedInAll} tries`);
}
if (fs.existsSync("data/stress.json")) {
  const { takeBack: t, deadline: d, edit: e, sizes } = read("data/stress.json");
  if (t) check("taken back: Bank A has everything again and Bank B can't accept any more", t.bankAHasEverythingBack && t.bankBTriesAnyway.refused);
  if (d) check("deadline passed: Bank B can't accept, Bank A has everything again, Bank B paid nothing", d.bankBAcceptsLate.refused && d.bankBSkipsTheAppsCheck.refused && d.bankAHasEverythingBack && d.bankBPaidNothing);
  if (e) check("edited offer: too dear is refused, the new price is paid once, the old terms and a second try are refused", e.bankBTriesToAccept.refused && e.paid === 900 && e.acceptsTheSameOfferTwice.refused && e.acceptsTheOldTerms.refused);
  for (const z of sizes ?? []) check(`${z.name}: same size as every other trade`, z.offer.callDataBytes === size("offer")[0] && z.accept.callDataBytes === size("accept")[0], `offer ${z.offer.callDataBytes} bytes, accept ${z.accept.callDataBytes} bytes`);
}

if (online) {
  const B = await import("./bank.mjs");
  const { readTx, sealedMessages } = await import("./chain.mjs");
  const tx = await B.provider.getTransaction(anchor.tx);
  const first = Math.min(...Object.values(rounds[1].private.txs).map((t) => t.block));
  check("the anchor is on the chain, before round 1", tx.data === `0x${anchor.manifestSha256}` && tx.blockNumber === anchor.block && anchor.block < first, `block ${anchor.block} < ${first}`);
  let same = 0;
  const wrong = [];
  const sealed = {};
  for (const i of all)
    for (const kind of ["private", "public"])
      for (const [name, t] of Object.entries(rounds[i][kind].txs)) {
        const now = await readTx(t.hash);
        const { hash, block, time, from, ...rec } = t;
        if (now.block === block && now.time === time && now.from === from && now.status === 1 && JSON.stringify(now.record) === JSON.stringify(rec)) same++;
        else wrong.push(`R${i} ${kind} ${name}`);
        if (kind === "private") (sealed[i] ??= []).push(...sealedMessages(now, name));
      }
  check("every trade transaction reads the same from the chain today", wrong.length === 0, wrong.length ? wrong.join(", ") : `${same} transactions`);

  if (fs.existsSync("data/view-keys.json")) {
    const keys = read("data/view-keys.json");
    const browser = await B.launch();
    process.env.TESTNET_SENDER_KEY ||= "0x" + "11".repeat(32); // any key will do: this only loads the app's crypto module
    const reader = await B.openBank(browser, "reader");
    const open = (viewKey, list) =>
      B.inApp(
        reader,
        async (_, a) => {
          const bytes = (h) => Uint8Array.from(h.slice(2).match(/../g) || [], (x) => parseInt(x, 16));
          const key = bytes(a.viewKey);
          return a.list.map((m) => {
            const r = window.enygmaCrypto.decryptNote(key, bytes(m.capsule), bytes(m.encNote));
            return "error" in r ? null : { token: String(r.tokenId), amount: String(r.amount) };
          });
        },
        { viewKey, list },
      );
    let agree = 0;
    const off = [];
    for (const i of all) {
      const got = {};
      for (const who of ["bankA", "bankB", "outsider"]) got[who] = await open(keys[who].viewKey, sealed[i]);
      sealed[i].forEach((m, j) => {
        const said = rounds[i].private.messages.find((x) => x.id === m.id).opensFor;
        if (["bankA", "bankB", "outsider"].every((w) => !!got[w][j] === said[w])) agree++;
        else off.push(`R${i} ${m.id}`);
      });
    }
    await browser.close();
    check("the published keys open the same messages again", off.length === 0, off.length ? off.join(", ") : `${agree} messages, 3 keys each`);
  }
  const order = execSync("git log --format=%cI --diff-filter=A -- data/guesses.json data/reveal.json").toString().trim().split("\n");
  check("the guesses were committed before the reveal", order.length === 2 && order[1] <= order[0], order.reverse().join(" then "));
}
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed} of ${results.length} checks passed`);
if (process.env.WRITE) fs.writeFileSync("data/check.json", JSON.stringify({ at: new Date().toISOString().replace(/\.\d+Z$/, "Z"), passed: results.length - failed, of: results.length, results }, null, 1) + "\n");
process.exit(failed ? 1 : 0);
