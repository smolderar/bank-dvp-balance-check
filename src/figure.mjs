// Draws the two pictures in the README from the saved results.
import fs from "node:fs";

const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const [guesses, reveal] = [read("data/guesses.json"), read("data/reveal.json")];
const [BG, ROW, YELLOW, GREY, OFF] = ["#0b0b0d", "#1a1a20", "#FFE94A", "#9a9aa2", "#4a4a54"];
const text = (x, y, s, size, fill = "#fff", weight = 400, anchor = "start") => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${weight}" text-anchor="${anchor}">${s}</text>`;
const page = (w, h, body, title) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${title}" font-family="Poppins, 'Segoe UI', Helvetica, Arial, sans-serif"><title>${title}</title><rect width="${w}" height="${h}" fill="${BG}"/>${body.join("")}</svg>\n`;

// 1. Twenty scored trades, one dot each: filled when the script guessed the hidden balance right.
{
  const out = [text(60, 92, "Can the other bank guess what I hold?", 48, "#fff", 700), text(60, 140, "28 private and 28 public test trades on Rayls testnet, 21-22 Dec 2026 UTC. One dot = one of 20 scored trades.", 26, GREY)];
  let y = 178;
  for (const [kind, label] of [["public", "Ordinary public balances"], ["private", "Private DvP, Enygma Public (testnet pilot)"]]) {
    out.push(`<rect x="40" y="${y}" width="1520" height="290" rx="14" fill="${ROW}"/>`, text(70, y + 52, label, 32, "#fff", 700));
    [["A", "Seller's bonds"], ["B", "Buyer's cash"]].forEach(([who, name], r) => {
      const g = guesses[`${kind} trades, balance of Bank ${who}`].guesses;
      const side = kind === "public" ? `${who}-public` : who;
      const hits = Object.keys(g).map((i) => g[i] === reveal.coins[i][side].coin);
      const cy = y + 122 + r * 96;
      out.push(text(70, cy + 10, name, 28));
      hits.forEach((ok, i) => out.push(`<circle cx="${350 + i * 45}" cy="${cy}" r="16" fill="${ok ? YELLOW : "none"}" stroke="${ok ? YELLOW : OFF}" stroke-width="3"/>`));
      out.push(text(1530, cy + 14, `${hits.filter(Boolean).length} of ${hits.length}`, 42, YELLOW, 700, "end"));
    });
    y += 310;
  }
  out.push(text(60, 848, "Filled = guessed right. A coin flip gets 10 of 20 on average, and 6 to 14 is the 95% range.", 27));
  fs.writeFileSync("data/guesses.svg", page(1600, 900, out, "Guessing the other bank's balance: 20 of 20 with public balances, 12 and 13 of 20 with private DvP on Enygma Public"));
}

// 2. The twelve sealed messages of one trade and the keys that open them, the same in all 28 rounds.
{
  const rounds = Array.from({ length: 28 }, (_, i) => read(`data/rounds/R${String(i + 1).padStart(2, "0")}.json`).private.messages);
  const opens = (id, who) => rounds.filter((m) => m.find((x) => x.id === id).opensFor[who]).length;
  const rows = [
    ["What Bank B gets", ["offer.note1"]],
    ["What Bank B pays, and where to", ["offer.terms", "offer.keys"]],
    ["Bank A's change: bonds it keeps", ["split.note1"]],
    ["Bank A's other notes: refund, payment, gas", ["split.note2", "split.note3", "offer.note2", "offer.note3", "offer.note4", "offer.note5"]],
    ["Bank B's change after paying", ["accept.note1", "accept.note2"]],
  ];
  const out = [text(60, 92, "12 sealed messages per trade: whose key opens what?", 46, "#fff", 700), text(60, 140, "Tried with three keys in 28 private trades on Enygma Public, a testnet pilot. 336 messages.", 26, GREY)];
  const cols = [["Bank A", "seller", "bankA", 1010], ["Bank B", "buyer", "bankB", 1220], ["Bank C", "not in the trade", "outsider", 1430]];
  for (const [n, sub, , x] of cols) out.push(text(x, 212, n, 30, "#fff", 700, "middle"), text(x, 244, sub, 22, GREY, 400, "middle"));
  rows.forEach(([label, ids], r) => {
    const y = 268 + r * 104;
    if (r % 2 === 0) out.push(`<rect x="40" y="${y}" width="1520" height="96" rx="14" fill="${ROW}"/>`);
    out.push(text(70, y + 59, label, 30, "#fff", 600));
    for (const [, , who, x] of cols) {
      const n = ids.reduce((t, id) => t + opens(id, who), 0);
      const full = n === ids.length * 28;
      if (n && !full) throw new Error("a message opened only sometimes");
      out.push(text(x, y + 59, full ? "opens" : "sealed", 30, full ? YELLOW : GREY, full ? 700 : 400, "middle"));
    }
  });
  out.push(text(60, 846, "According to Rayls, the designated auditor can read both banks, both tokens and both amounts.", 27));
  fs.writeFileSync("data/keys.svg", page(1600, 900, out, "Which key opens which of the 12 sealed messages of a private trade: Bank A its own notes, Bank B the terms and its own change, Bank C none"));
}
