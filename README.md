# How can two banks settle tokenized assets on-chain without revealing their balances to each other?

Two banks can settle tokenized assets on-chain without revealing their balances to each other by swapping both sides in one atomic trade (delivery versus payment, or DvP) on a network that shares the trade terms but not the balances. Canton, Paladin, ZKsync Prividium and Rayls each hide trades from outsiders in their own way; in my 28 private test trades on Rayls' Enygma Public testnet pilot, the other bank could open the trade terms but not the seller's remaining balance. The designated auditor can read both sides, according to Rayls.

Most pages I read say what the public can see. I wanted to know what the *other bank* can see, so I tested that on Rayls on 21 and 22 December 2026 (UTC).

## What I found

I made two test banks trade 10 test bonds for 1,000 test cash, 28 times. Before each trade a hidden coin decided whether a bank held a small balance or one about 100 times larger. A script then played the other bank: it got the amounts Bank B could open, plus the size, gas, event counts and timing of each transaction in the trade, and guessed "small" or "large".

![Twenty dots per row: with public balances the script guessed right 20 of 20 times for both banks, with private DvP 12 and 13 of 20](data/guesses.svg)

| 20 scored trades per bank | Seller's bonds guessed right | Buyer's cash guessed right |
|---|---|---|
| Private DvP, Enygma Public testnet pilot | **12 of 20** | **13 of 20** |
| Separate trades with ordinary public balances, on a small test contract of mine | 20 of 20 | 20 of 20 |

Pure chance gives 10 of 20, and 6 to 14 is the 95% chance range. So the private trades told the script no more than luck would, and the public trades gave the balance away every time.

Three more results:

- **Who can open the messages.** 336 sealed messages from the 28 trades, each tried with three keys. Bank B's key opened what it was offered, what it had to pay, where to pay, and its own change. Bank A's change opened only with Bank A's key. An uninvolved Bank C opened none.
- **Trying every amount.** Bank B knows how a balance is hashed, so in the last trade I let it try all 600,001 amounts from 0.00 to 6,000.00 with the six salts it was given and with none: 4,200,007 tries, no match. With Bank A's own salt, the same search found the 35.55 bonds Bank A had left.
- **A closed bank network.** On a local four-bank Rayls Private Network, the Hub that every member reads never showed the bonds traded, the cash paid, Bank B's cash deposit or what was left, in 4 trades out of 4. In one of the four I also asked the network operator's audit service, and it read both sides.

## Who sees what when two banks trade on Rayls

"Tested" is my own check, "docs" is what Rayls documents.

| Who is looking | Trade terms | Bank A's remaining balance | How I know |
|---|---|---|---|
| Bank B, the other side | Yes: assets, amounts, deadline and who made the offer | No. It learns Bank A has at least what it offers | Tested on testnet |
| Bank C, an uninvolved bank | No | No | Tested on testnet and on a local Private Network |
| The public (Enygma Public) | "That a DvP was offered, its deadline, and that it later settled, was edited or was taken back" | No | [Rayls blog][dvp-blog], tested |
| Other members of a Private Network | They see that a swap happened, not the amounts | No, but they see what each bank issues, and they saw the bond deposit in my runs | [Privacy][privacy-docs] and [DvP][dvp-docs] docs, tested locally |
| Designated auditor (Enygma Public) | Yes, all of it | Yes | [Rayls blog][dvp-blog] and [docs][who-public] |
| Network operator (Private Network) | Yes, all of it | "Only what crosses the Hub" | [Docs][privacy-docs], tested once locally |

Enygma Public is a testnet pilot. On it, the Rayls Foundation holds the auditor key.

## How the trade hides the balance

![Which key opens which of the 12 sealed messages: Bank A its own notes, Bank B the terms and its own change, Bank C none](data/keys.svg)

1. **Balances are commitments.** The chain stores each balance as "a hash of its owner's spend key, a salt, the amount and the token" ([Rayls blog][dvp-blog]). Without the salt nobody can test a guess.
2. **Bank A offers exactly 10 bonds.** Its wallet first splits them off its balance. A zero-knowledge proof shows the bonds are real and unspent; the amount left goes into a new commitment that Bank A can open and Bank B can't.
3. **The offer carries sealed messages.** Three open for Bank B: what it gets, what it pays, and the key to pay to. The rest open for Bank A.
4. **Bank B accepts.** At that moment "a single onchain call spends both sides and creates the new balances for each of them" ([Rayls blog][dvp-blog]). Both legs settle, or neither does.
5. **The designated auditor can read both sides** ([Rayls blog][dvp-blog]). It can't move the funds ([docs][who-public]).

In my trades each step had the same size every time, whatever the balance was: 6,788 bytes for the split, 12,036 for the offer and 5,060 for the acceptance. Offer to settlement took 14 to 26 seconds.

## What do the other bank and the public still learn?

- Bank B knows Bank A had at least 10 bonds. After 28 trades it knows it bought 280 bonds in total, and nothing about the rest: Bank A's real balance moved between 41.01 and 5,983.06.
- Moving tokens in and out of the shielded balance is public. It shows the address, the token and the amount ([docs][who-public]). A bank that shields an amount and trades straight away gives a good first guess.
- On a Private Network, members see "the amount and the participant of every mint and burn" ([docs][privacy-docs]). My search found those numbers, and the bonds Bank A put into DvP. The docs also describe visible NFT deposits and withdrawals ([docs][dvp-docs]).
- If members of a Private Network must not learn each other's activity, the docs say to "plan for at least four participants" ([docs][privacy-docs]).

## What happens when the trade doesn't go to plan

One run each, on the same testnet, except two that I set up again and repeated: the price change, and the 4,000-bond trade below (`PLAN-ADDENDUM-4.md`):

- **Bank A changes its mind.** It took the offer back before Bank B accepted and had all its bonds again. When Bank B tried to accept afterwards, the contract refused.
- **Nobody accepts.** After the deadline the app refused Bank B, and so did the contract when my script skipped the app's check. Bank A got its bonds back and Bank B had paid nothing.
- **Bank B can't pay.** Its app stopped the acceptance, and on Bank A's side the offer simply stayed open. So Bank A didn't learn that Bank B was short.
- **Bank A lowers the price.** Bank B paid the new price once. The contract refused the old terms, and it refused a second acceptance.

Three trades with other sizes settled too: 1 bond for 100 cash, 4,000 bonds for 400,000 cash, and one with the two assets swapped. Each offer and each acceptance had the same number of bytes as in the 28 trades above, so the size of the trade doesn't show in the size of the transaction.

## How do Canton, Paladin, Prividium and Zama handle it?

I looked for one sentence in each project's pages: what can the other bank see of my balance after a trade?

| Network | Who can read everything | What the docs say about the other side |
|---|---|---|
| Canton | "Nobody; each party sees its own share" ([Quant][quant]). "Your validator is the one entity that sees all your party's data"; the synchronizer can't read amounts ([docs][canton-privacy]) | In a DvP each side sees "Both legs", a third party "Nothing" ([docs][canton-use]). Holdings after a DvP: not stated. In the loan example, banks don't see "Other banks' positions". In the securities example, "The regulator observes all holdings (for compliance) without that data being public" |
| Paladin, Noto tokens | The notary, which checks owners and amounts ([docs][noto]) | Not stated |
| Paladin, Zeto tokens | "Only the parties" ([Quant][quant]) | "An account's balance is not known by querying the smart contract" ([docs][zeto]). Counterparty: not stated |
| ZKsync Prividium | The operator "can still read every balance" ([Quant][quant]) | Filtered calls "return only data associated with the caller's wallets", unless the caller has an elevated permission ([docs][prividium]) |
| Zama (encrypted tokens) | "Nobody, unless enough trustees collude" ([Quant][quant]) | "Your balance, transfer amounts, and transaction details remain private by default", and the holder can name observers ([Zama][zama]). Addresses stay public ([Quant][quant]) |
| Rayls Private Networks | The network operator, for what crosses the Hub ([docs][privacy-docs]) | A participant can't see "The other participants' messages and balances" |
| Rayls Enygma Public, testnet pilot | The designated auditor ([docs][who-public]) | The counterparty sees "The offer's terms, and who made it" ([blog][dvp-blog]). Balance: tested here |

Quant's overview of 6 November 2026 sorts these schemes by where the trust sits. It puts Rayls Enygma next to Aztec, Zeto and Zcash, under mathematics ([Quant][quant]). The table doesn't mention the designated auditor.

I tested only Rayls. "Not stated" means the pages I read on 21 and 22 December 2026 don't say it, not that a network shows it.

**Which one fits?** If every bank already runs a Canton validator, Canton is the short road. If a trusted issuer should approve each move, Paladin's Noto does that. If one operator runs the platform for its own clients, look at Prividium. If the banks compete, want zero-knowledge proofs to hide their balances from each other, and need a designated auditor or network operator who can read the trades, that is the case Rayls is built for. This is my reading, not a ranking.

## Why banks care

A policy note of 10 September 2026 by Jan Camenisch (Category Labs) and Thomas Moser (Swiss National Bank) says wholesale payment flows can reveal a bank's "underlying clients, or liquidity positions", and that such risks are "amplified on DLT platforms shared by competing institutions" ([SUERF][suerf]). A dealer who knows how many bonds you still have to sell can price against you.

## Seven questions to ask before you sign

1. After a trade, what exactly can the other bank open: the terms, or also what I have left?
2. Who can read everything, who appoints them, and can they move funds?
3. Does the public record change with the size of the trade?
4. Which steps are public: issuing, deposits, withdrawals?
5. If the other side never accepts, who can take the asset back, and when?
6. If the other side can't pay, what do I learn about it?
7. Can I check all this with my own keys on a test network first?

My answers for Rayls after these tests:

1. The terms, and that you have at least what you offer. Not what you have left.
2. The designated auditor on Enygma Public (the Rayls Foundation holds the key on this pilot) or the operator of a Private Network. They can read, not move funds ([docs][who-public]); a Private Network operator can also freeze a token for a participant ([docs][privacy-docs]).
3. Not in my trades: 1 bond or 4,000, the transactions had the same size.
4. On Enygma Public, moving tokens into and out of the shielded balance. On a Private Network, issuing, and NFT deposits and withdrawals ([docs][dvp-docs]); my bond deposit showed too.
5. On Enygma Public, only the bank that offered can take it back early. After the deadline "anyone can return the note, but only to her" ([Rayls blog][dvp-blog]). On a Private Network, either side can cancel a pending swap ([docs][dvp-docs]).
6. Nothing, in my test. The offer stayed open.
7. Yes. The Enygma Public testnet is open, and the scripts I used are in this repo.

## FAQ

**Can the other bank see my balance in an on-chain DvP?** With public token balances, yes: anyone can read it. In my private test trades on Rayls, the other bank opened the terms and its own change, and nothing about what was left.

**What is atomic DvP?** Delivery versus payment in one step: the asset and the cash move together, or neither moves.

**Can an auditor still check the trades?** Yes. On Rayls, balances are shielded from the public and from the other bank, not from the designated auditor (Enygma Public) or the network operator (Private Networks).

**How long does an offer stay open?** On Enygma Public, a day by default. The bank that offers can pick any deadline at least ten minutes away, or none ([Rayls blog][dvp-blog]).

**Which assets can two banks swap on a Private Network?** An Enygma token against an ERC-721 or a fungible ERC-1155 token ([docs][dvp-docs]).

**Is this live?** Enygma Public is a testnet pilot with test tokens. Rayls Private Networks are the version for closed groups of banks; I ran one locally with the official tools.

## Check it yourself

Everything is in this repo. A hash of the plan, the scripts and the hidden coins went on the Rayls testnet [before round 1][anchor] (21 December 2026, 22:54:24 UTC). The guesses were committed at 05:57 UTC on 22 December, and the coins were opened after that.

```
npm install
npx playwright install chromium   # only for the full check, without "offline"
node src/check.mjs offline   # re-derives every score from the saved rounds
node src/check.mjs           # also re-reads every transaction from the testnet
node src/check-local.mjs     # the local Private Network runs
```

The last full run on a fresh GitHub runner passed 43 of 43 checks (22 December 2026, 07:48 UTC), and 14 of 14 for the local network. `src/tamper.mjs` changes copies of the results on purpose; the checker caught all 7 changed copies.

| Claim | File |
|---|---|
| Scores, coins, second look at every clue | `data/guesses.json`, `data/reveal.json` |
| All clues together | `data/together.json` |
| What each key opens | `data/rounds/R01.json` to `R28.json`, `data/view-keys.json` |
| What each opened message says | `data/notes.json` |
| Trying every amount | `data/match.json` |
| Trades that don't go to plan | `data/stress.json` |
| Local Private Network, member and operator view | `local/run-1` to `run-3`, `local/operator-view` |
| Plan and its additions | `PLAN.md`, `PLAN-ADDENDUM.md` to `-4.md`, `local/PLAN-LOCAL.md` |

## Scope

- Test tokens on a public testnet, and throwaway local networks. All banks are my own test accounts, run by script.
- "Settled" here means that both test tokens moved in one transaction, not legal settlement.
- The coin test covers one trade size and two balance ranges per bank. It shows that this script found no clue, with planted clues as a control; it is not a security proof or an audit.
- With clues planted on purpose, the script caught one extra byte of data and a 100,000 gas difference. It missed 10,000 gas, because gas varies more than that from trade to trade.
- For Bank A, the clue the script picked in practice gave the same answer in all 20 scored rounds. So I also tried every clue over all 28 rounds, one by one and all together. Neither did better than reshuffled coins.
- Rounds 8 to 22 and 24 to 28 ran with a revised set-up script after two stops; `PLAN-ADDENDUM-2.md` says what changed and why.
- The auditor's view on Enygma Public comes from the Rayls blog and docs. I tested the operator's view on a local Private Network only.

## Sources

Read on 21 and 22 December 2026. The full list with quotes is in [SOURCES.md](SOURCES.md).

- [DvP on the Rayls Enygma Public testnet][dvp-blog], Rayls, 27 November 2026
- [Who sees what in Enygma Public][who-public], Rayls docs
- [Private DvP with Enygma][dvp-docs] and [Privacy and auditing][privacy-docs], Rayls docs
- [Canton use cases][canton-use] and [privacy model][canton-privacy], Canton docs
- [Noto][noto] and [Zeto][zeto], Paladin docs
- [Prividium access model][prividium], ZKsync docs
- [ERC-7984, the confidential token standard][zama], Zama, 17 February 2026
- [What privacy really means for tokenised money][quant], Quant, 6 November 2026
- [Privacy in wholesale cross-border payments][suerf], SUERF Policy Note 420, 10 September 2026

Rayls: [rayls.com](https://www.rayls.com/?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar). Try the trade yourself on the [Enygma Public testnet](https://enygma-testnet.rayls.com/?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar).

I'm part of The Rail, the Rayls community program, which rewards contributions.

[anchor]: https://testnet-explorer.rayls.com/tx/0xc6d2e7fb12261bb72e8789d252adf413d983da587e0292ee9d453a5e27f38742
[dvp-blog]: https://www.rayls.com/blog/rayls-enygma-dvp-testnet?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar
[who-public]: https://docs.rayls.com/docs/enygma-public-who-sees-what?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar
[dvp-docs]: https://docs.rayls.com/docs/enygma-private-dvp?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar
[privacy-docs]: https://docs.rayls.com/docs/enygma-privacy-and-auditing?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar
[canton-use]: https://docs.canton.network/overview/understand/use-cases
[canton-privacy]: https://docs.canton.network/appdev/deep-dives/privacy-model
[noto]: https://lf-decentralized-trust-labs.github.io/paladin/head/architecture/noto
[zeto]: https://lf-decentralized-trust-labs.github.io/paladin/head/architecture/zeto
[prividium]: https://docs.prividium.com/getting-started/introduction/access-model
[zama]: https://www.zama.org/post/erc-7984-the-confidential-token-standard-explained
[quant]: https://quant.network/perspectives/what-privacy-really-means-for-tokenised-money/
[suerf]: https://www.suerf.org/publications/suerf-policy-notes-and-briefs/privacy-in-wholesale-cross-border-payments-assessing-project-agora/
