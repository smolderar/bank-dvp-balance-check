// Draws the pictures from the saved results: an SVG and a PNG of each, in data/pictures.
// Yellow marks what somebody can read, guessed right or found. Grey means sealed.
import fs from "node:fs";
import { chromium } from "playwright";

const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const [guesses, reveal, match, stress, notes] = ["guesses", "reveal", "match", "stress", "notes"].map((f) => read(`data/${f}.json`));
const rounds = Array.from({ length: 28 }, (_, i) => read(`data/rounds/R${String(i + 1).padStart(2, "0")}.json`));
const [BG, CARD, LINE, YELLOW, GREY, WHITE] = ["#0b0b0d", "#1b1b22", "#5a5a66", "#FFE94A", "#b4b4be", "#ffffff"];
const W = 1080;
const num = (n) => n.toLocaleString("en-US");

const text = (x, y, s, size = 34, fill = WHITE, weight = 400, anchor = "start") => [].concat(s).map((line, i) => `<text x="${x}" y="${y + i * size * 1.3}" font-size="${size}" fill="${fill}" font-weight="${weight}" text-anchor="${anchor}">${line}</text>`).join("");
const box = (x, y, w, h, fill = CARD, stroke = "none", r = 18) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="3"/>`;
const sealed = (x, y, w, h, r = 12) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#sealed)" stroke="${LINE}" stroke-width="3"/>`;
const dot = (x, y, on, r = 16) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${on ? YELLOW : "none"}" stroke="${on ? YELLOW : LINE}" stroke-width="3"/>`;
const lock = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-26 0v-22a26 26 0 0 1 52 0v22" fill="none" stroke="${GREY}" stroke-width="11"/><rect x="-42" y="0" width="84" height="66" rx="10" fill="${GREY}"/></g>`;
const heading = (title, sub) => text(60, 104, title, 54, WHITE, 700) + text(60, 104 + [].concat(title).length * 70, sub, 34, GREY);
const pictures = [];
const picture = (name, h, title, body, w = W) =>
  pictures.push({
    name, w, h,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${title}" font-family="Poppins, 'Segoe UI', Helvetica, Arial, sans-serif"><title>${title}</title><defs><pattern id="sealed" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="#23232b"/><rect width="5" height="14" fill="#3a3a45"/></pattern></defs><rect width="${w}" height="${h}" fill="${BG}"/>${body.join("")}</svg>\n`,
  });

// The Canton and Paladin runs: how often each reader was right, over all runs together.
const RUNS = fs.readdirSync("data").filter((d) => /^networks/.test(d) && fs.existsSync(`data/${d}/results.json`)).map((d) => read(`data/${d}/results.json`).networks);
const right = (net, key) => { const r = RUNS.map((x) => x[net].readers[key]); return [r.reduce((s, x) => s + x.right, 0), r.reduce((s, x) => s + x.of, 0)]; };

const last = rounds[27];
const say = (id) => notes["round 28"][id];
const amount = (id) => Number(say(id).split(": ")[1].split(" ")[0]);
const [keeps, sells] = [amount("split.note1"), amount("split.note2")];

// 1. The idea in one picture.
picture("1-cover", 900, "After a private trade the other bank can open the trade, not what the seller has left", [
  text(90, 150, "What can the other bank see?", 84, WHITE, 700),
  box(90, 220, 700, 500, CARD, YELLOW), box(810, 220, 700, 500, CARD, LINE),
  text(140, 305, "The trade", 56, YELLOW, 700), text(860, 305, "What the seller has left", 50, WHITE, 700),
  text(140, 410, [`${sells} bonds`, "1,000 in cash", "where to pay"], 58), text(140, 680, "opens", 44, YELLOW, 700),
  sealed(860, 365, 600, 210), lock(1160, 455, 1.25), text(860, 680, "sealed", 44, GREY, 700),
  text(90, 805, ["28 private test trades, Enygma Public testnet pilot,", "21-22 December 2026 (UTC)"], 42, GREY),
], 1600);

// 2. Who can open what the seller has left? Sources for every row are in SOURCES.md.
{
  const rows = [
    ["Canton", "live · spec, tested locally", ["its validator,", "the token's issuer"]],
    ["Paladin, Noto tokens", "Agorá prototype · tested locally", ["the notary"]],
    ["ZKsync Prividium", "live · Quant", ["the chain's operator"]],
    ["ERC-7984 tokens (Zama)", "live · code, checked on-chain", ["an observer, if the", "seller names one"]],
    ["CMTAT Confidential (Taurus)", "test networks · docs", ["observers the", "issuer registers"]],
    ["Paladin, Zeto tokens", "open source · tested locally", ["nobody, in", "my test"]],
    ["Rayls Private Network", "in production · docs", ["the network", "operator"]],
    ["Rayls Enygma Public", "testnet pilot · docs", ["the designated", "auditor"]],
    ["Ordinary public token", "live · tested", ["everyone"], true],
  ];
  const out = [heading(["Who else can open what", "the seller has left?"], ["Eight designs and an ordinary token, 24 December 2026.", "After the dot: how I know."])];
  rows.forEach(([name, status, who, open], i) => {
    const y = 340 + i * 124;
    if (i % 2 === 0) out.push(box(40, y, 1000, 116));
    out.push(text(70, y + 50, name, 36, WHITE, 700), text(70, y + 94, status, 30, GREY), text(660, y + (who.length > 1 ? 50 : 70), who, 34, open ? YELLOW : WHITE, open ? 700 : 400));
  });
  out.push(text(60, 1515, ["ERC-7984 and CMTAT: enough of the decrypting nodes", "together could open a balance too."], 30, GREY));
  picture("2-designs", 1600, "Who else can open what the seller has left, in eight designs and with an ordinary public token", out);
}

// 3. One private trade in three transactions.
{
  const clock = (t) => `${new Date(t * 1000).toISOString().slice(11, 19)} UTC`;
  const { split, offer, accept } = last.private.txs;
  const step = (y, h, n, name, time) => box(40, y, 1000, h) + `<circle cx="100" cy="${y + 66}" r="34" fill="${YELLOW}"/>` + text(100, y + 80, n, 40, BG, 700, "middle") + text(160, y + 80, name, 44, WHITE, 700) + text(1010, y + 78, time, 32, GREY, 400, "end");
  const total = keeps + sells;
  const cut = Math.round((900 * sells) / total);
  picture("3-one-trade", 1360, `One private trade in three steps: Bank A splits ${total} bonds into ${sells} and ${keeps}, offers the ${sells}, and Bank B accepts`, [
    heading(["One private trade,", "step by step"], "Trade 28, 22 Dec 2026, Enygma Public (testnet pilot)"),
    step(290, 330, "1", "Split", clock(split.time)),
    text(80, 430, `Bank A cuts ${total} bonds into two sealed notes`, 34),
    box(80, 460, cut, 76, YELLOW, YELLOW, 12), sealed(80 + cut + 8, 460, 912 - cut, 76), text(80, 586, `${sells} to sell`, 34, YELLOW, 700), text(1000, 586, `${keeps} to keep`, 34, GREY, 700, "end"),
    step(640, 280, "2", "Offer", clock(offer.time)),
    text(80, 780, [`The ${sells} are locked. Bank B can open three messages:`, "what it gets, what it pays, where to pay"], 34),
    text(80, 886, "A proof shows the bonds are real and unspent", 34, GREY),
    step(940, 240, "3", "Accept", clock(accept.time)),
    text(80, 1080, [`${sells} bonds go to Bank B and 1,000 in cash to Bank A,`, "in one transaction"], 34),
    text(60, 1255, [`Bank B never gets a key to the ${keeps}.`], 40, YELLOW, 700),
    text(60, 1310, "The designated auditor can read both sides.", 34, GREY),
  ]);
}

// 4. Twenty scored trades, one dot each: filled when the script guessed the hidden balance right.
{
  const out = [heading(["Can the other bank", "guess the balance?"], "One dot = one scored trade. Yellow = guessed right.")];
  let y = 290;
  for (const [kind, label] of [["public", "Ordinary public balances"], ["private", "Private trades, Enygma Public (testnet pilot)"]]) {
    out.push(box(40, y, 1000, 400), text(70, y + 60, label, 36, WHITE, 700));
    [["A", "Seller's bonds"], ["B", "Buyer's cash"]].forEach(([who, name], r) => {
      const g = guesses[`${kind} trades, balance of Bank ${who}`].guesses;
      const side = kind === "public" ? `${who}-public` : who;
      const hits = Object.keys(g).map((i) => g[i] === reveal.coins[i][side].coin);
      const top = y + 130 + r * 150;
      out.push(text(70, top, name, 34, GREY), text(1010, top + 4, `${hits.filter(Boolean).length} of ${hits.length}`, 50, YELLOW, 700, "end"));
      hits.forEach((ok, i) => out.push(dot(88 + i * 47.6, top + 52, ok)));
    });
    y += 420;
  }
  out.push(text(60, 1180, "A coin flip gets 10 of 20. 6 to 14 is the 95% range.", 34), text(60, 1228, "Rayls testnet, 21-22 December 2026 (UTC)", 30, GREY));
  picture("4-guesses", 1270, "Guessing the other bank's balance: 20 of 20 with public balances, 12 and 13 of 20 with private trades", out);
}

// 5. The twelve sealed messages of a trade and the keys that open them, the same in all 28 rounds.
{
  const ids = last.private.messages.map((m) => m.id);
  const opens = (id, who) => rounds.filter((r) => r.private.messages.find((m) => m.id === id).opensFor[who]).length;
  const out = [heading(["12 sealed messages:", "whose key opens what?"], ["28 private trades on Enygma Public, a testnet pilot.", "336 messages, each tried with three keys."])];
  [["Bank B, the buyer", "bankB", ["What it gets, what it pays, where to pay,", "and its own change"]], ["Bank A, the seller", "bankA", ["Its own notes, including its change"]], ["Bank C, not in the trade", "outsider", ["Nothing"]]].forEach(([name, who, what], r) => {
    const y = [340, 630, 875][r];
    const n = ids.filter((id) => opens(id, who) === 28).length;
    if (ids.some((id) => ![0, 28].includes(opens(id, who)))) throw new Error("a message opened only sometimes");
    out.push(box(40, y, 1000, r ? 225 : 270), text(70, y + 62, name, 40, WHITE, 700), text(1010, y + 64, `${n} of ${ids.length}`, 50, n ? YELLOW : GREY, 700, "end"));
    ids.forEach((id, i) => out.push(opens(id, who) ? box(70 + i * 79, y + 96, 66, 52, YELLOW, YELLOW, 8) : sealed(70 + i * 79, y + 96, 66, 52, 8)));
    out.push(text(70, y + 198, what, 34, GREY));
  });
  picture("5-keys", 1140, "Of the 12 sealed messages in a trade, Bank B's key opens 5, Bank A's key the other 7 and Bank C's key none", out);
}

// 6. Every amount from 0.00 to 6,000.00, tried with every salt Bank B was given.
{
  const bar = (y, found) => sealed(80, y, 920, 34, 8) + (found === undefined ? "" : `<rect x="${80 + (920 * found) / 6000 - 6}" y="${y - 12}" width="12" height="58" rx="4" fill="${YELLOW}"/>`);
  const [control, own] = [match.control.found[0].amount, match.withBankAsOwnSalt.found[0].amount];
  if (match.bankBTries.some((t) => t.found.length)) throw new Error("a match");
  const out = [heading(["Can Bank B try", "every amount?"], "Trade 28 on Enygma Public (testnet pilot)")];
  out.push(box(40, 290, 1000, 520), text(70, 380, num(match.triedInAll), 80, WHITE, 700), text(520, 378, "tries, no match", 44, WHITE, 700), text(70, 440, `${match.bankBTries.length} searches of ${num(match.bankBTries[0].tried)} amounts, 0.00 to 6,000.00`, 34, GREY));
  match.bankBTries.forEach((t, i) => out.push(bar(480 + i * 45)));
  out.push(box(40, 830, 1000, 390), text(70, 890, "Two controls: does the search work?", 36, WHITE, 700));
  out.push(text(80, 950, `Bank B's own payment: found, ${num(control)} in cash`, 34), bar(980, control), text(80, 1070, `With Bank A's secret number: found, ${own} bonds`, 34), bar(1096, own));
  out.push(text(80, 1190, "0", 30, GREY), text(1000, 1190, "6,000", 30, GREY, 400, "end"));
  picture("6-every-amount", 1260, `${num(match.triedInAll)} tries with what Bank B knows gave no match; the same search with Bank A's own secret number found the ${own} bonds`, out);
}

// 7. The size of a trade doesn't show in the size of its transactions.
{
  const trades = [["1 bond", stress.sizes[0]], ["10 bonds, all 28 trades", null], ["4,000 bonds", stress.sizes[1]], ["Swapped: Bank A pays cash for bonds", stress.sizes[2]]];
  const out = [heading(["Does a bigger trade", "look bigger?"], "Bytes on the chain, Enygma Public (testnet pilot)")];
  trades.forEach(([name, t], r) => {
    const [offer, accept] = t ? [t.offer.callDataBytes, t.accept.callDataBytes] : ["offer", "accept"].map((s) => { const all = new Set(rounds.map((x) => x.private.txs[s].callDataBytes)); if (all.size > 1) throw new Error("sizes differ"); return [...all][0]; });
    const y = 290 + r * 200;
    const scale = 932 / 17096;
    out.push(box(40, y, 1000, 184), text(70, y + 58, name, 38, WHITE, 700), box(70, y + 84, offer * scale, 70, WHITE, WHITE, 10), box(78 + offer * scale, y + 84, accept * scale, 70, GREY, GREY, 10));
    out.push(text(90, y + 132, `offer ${num(offer)}`, 34, BG, 700), text(98 + offer * scale, y + 132, `accept ${num(accept)}`, 32, BG, 700));
  });
  out.push(text(60, 1150, "Same bytes every time. Gas moves a little.", 36, WHITE, 700));
  picture("7-size", 1200, "The offer takes 12,036 bytes and the acceptance 5,060, whether 1, 10 or 4,000 bonds change hands", out);
}

// 8. A closed network of four banks: what the shared Hub shows, and what the operator's audit service reads.
{
  const hubs = ["run-1", "run-2", "run-3", "operator-view"].map((d) => read(`local/${d}/hub.json`));
  const audit = JSON.stringify(read("local/operator-view/audit-details.json"));
  const rows = [["Bonds Bank A issued", "bonds Bank A issued"], ["Cash Bank B issued", "cash Bank B issued"], ["Bank A's bond deposit", "bonds Bank A put on deposit"], ["Bank B's cash deposit", "cash Bank B put on deposit"], ["Bonds traded", "bonds traded"], ["Cash paid", "cash paid"], ["Bonds left on deposit", "bonds left on deposit"], ["Cash left on deposit", "cash left on deposit"]];
  const out = [heading(["What does a closed bank", "network show its members?"], ["Local Rayls Private Network, four banks,", "four trades, 22 December 2026"])];
  out.push(text(680, 375, ["The Hub all", "banks read"], 30, WHITE, 700, "middle"), text(910, 375, ["Operator's audit", "service, one run"], 30, WHITE, 700, "middle"));
  rows.forEach(([name, key], r) => {
    const y = 450 + r * 88;
    const seen = hubs.map((h) => Object.keys(h.found[key]).length > 0);
    if (new Set(seen).size > 1) throw new Error("the four runs differ");
    const read_ = audit.includes(`"${hubs[3].looked[key]}"`);
    if (r % 2 === 0) out.push(box(40, y, 1000, 80));
    out.push(text(70, y + 52, name, 34), dot(680, y + 40, seen[0], 18), read_ ? dot(910, y + 40, true, 18) : text(910, y + 52, "not asked", 28, GREY, 400, "middle"));
  });
  out.push(dot(78, 1206, true, 16), text(110, 1218, "shown", 32), dot(300, 1206, false, 16), text(332, 1218, "searched for, not found (4 of 4)", 32));
  picture("8-hub", 1270, "On the shared Hub the bonds traded, the cash paid, the cash deposit and what was left never appeared; the operator's audit service read the trade", out);
}

// 9. Who can read what on Rayls.
{
  const rows = [
    ["Bank B, the other side", "tested", true, false],
    ["Bank C, not in the trade", "tested", false, false],
    ["The public", "Rayls blog", false, false],
    ["Other members of a", "tested locally, docs", false, false, "Private Network"],
    ["Designated auditor", "Rayls blog and docs", true, true, "(Enygma Public)"],
    ["Network operator", "terms tested once locally, docs", true, "part", "(Private Network)"],
  ];
  const out = [heading(["Who can read a", "private trade on Rayls?"], "Yellow = can read it. Enygma Public is a testnet pilot.")];
  out.push(text(700, 318, ["The", "terms"], 34, WHITE, 700, "middle"), text(910, 318, ["What the", "seller has left"], 34, WHITE, 700, "middle"));
  rows.forEach(([name, how, terms, left, more], r) => {
    const y = 400 + r * 160;
    if (r % 2 === 0) out.push(box(40, y, 1000, 152));
    out.push(text(70, y + (more ? 46 : 66), more ? [name, more] : name, 36, WHITE, 700), text(70, y + (more ? 134 : 112), how, 28, GREY), dot(700, y + 76, terms, 22));
    out.push(left === "part" ? text(910, y + 68, ["only what", "crosses the Hub"], 28, YELLOW, 600, "middle") : dot(910, y + 76, left, 22));
  });
  picture("9-who-reads-what", 1390, "On Rayls the other bank reads the terms but not what the seller has left; the designated auditor or the network operator can read the trade", out);
}

// 10. The same trade on other networks: who could tell what a bank had left?
if (RUNS.length) {
  const of = (p) => `${p[0]} of ${p[1]}`;
  const rows = [
    ["Ordinary public token", "my trades, Rayls testnet", [20, 20], ["everyone"]],
    ["Canton, version 1", "token standard, local network", right("canton-v1", "bankB about Bank A"), ["the token's issuer", of(right("canton-v1", "registry about Bank A"))]],
    ["Canton, version 2", "token standard, local network", right("canton-v2", "bankB about Bank A"), ["the token's issuer", of(right("canton-v2", "registry about Bank A"))]],
    ["Paladin, Noto bonds", "local network", right("paladin", "bankB about Bank A"), ["the notary", of(right("paladin", "issuer about Bank A"))]],
    ["Paladin, Zeto cash", "local network", right("paladin", "bankA about Bank B"), ["nobody,", "in my test"]],
    ["Rayls Enygma Public", "testnet pilot", [12, 20], ["the designated", "auditor (docs)"]],
  ];
  const out = [heading(["Same trade, other network:", "who knows what is left?"], ["A script guessed a hidden balance from everything", "a node was given. A coin flip gets half of them right."])];
  out.push(text(600, 350, ["The other bank", "guessed right"], 28, WHITE, 700, "middle"), text(870, 350, ["Who else", "can read it"], 28, WHITE, 700, "middle"));
  rows.forEach(([name, where, other, who], r) => {
    const y = 412 + r * 126;
    if (r % 2 === 0) out.push(box(40, y, 1000, 118));
    out.push(text(70, y + 52, name, 34, WHITE, 700), text(70, y + 94, where, 27, GREY), text(600, y + 74, of(other), 42, r ? WHITE : YELLOW, 700, "middle"));
    out.push(text(870, y + (who.length > 1 ? 50 : 70), who, 32, r === 4 ? GREY : YELLOW, 700, "middle"));
  });
  out.push(text(60, 1216, ["The seller's bonds; for Zeto the buyer's cash. Canton and", "Paladin: official test tokens, 24 December 2026 (UTC)."], 30, GREY));
  picture("10-other-networks", 1290, "The other bank guessed a hidden balance no better than luck on Canton, Paladin and Rayls; the token's issuer on Canton and the notary of Paladin's Noto bonds knew it every time", out);
}

fs.mkdirSync("data/pictures", { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ["--font-render-hinting=none"] });
const page = await browser.newPage({ deviceScaleFactor: 2 });
for (const { name, w, h, svg } of pictures) {
  fs.writeFileSync(`data/pictures/${name}.svg`, svg);
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700&display=block" rel="stylesheet"><style>body{margin:0}svg{display:block}</style>${svg}`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `data/pictures/${name}.png` });
}
await browser.close();
console.log(pictures.length, "pictures");
