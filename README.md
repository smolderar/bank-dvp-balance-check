# How can two banks settle tokenized assets on-chain without revealing their balances to each other?

Two banks can settle tokenized assets on-chain without revealing their balances to each other by swapping both sides in one atomic trade (delivery versus payment, or DvP) on a network that shares the terms of the trade but not the balances. Canton, Paladin, ZKsync Prividium and Rayls each hide trades from outsiders in their own way; in my 28 private test trades on Rayls' [Enygma Public testnet pilot](https://docs.rayls.com/docs/try-enygma-public-on-testnet?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar), the other bank could open the terms, but not what the seller had left. The designated auditor can read both sides, according to [Rayls](https://www.rayls.com/blog/rayls-enygma-dvp-testnet?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar).

Most pages I read say what the public can see. I wanted to know what the *other bank* can see, so I tested that on 21 and 22 December 2026 (UTC). This page has the answer, the data and the scripts.

## What I found

I made two test banks trade 10 test bonds for 1,000 test cash, 28 times. Before each trade a hidden coin decided whether a bank held a small balance or one about 100 times larger. A script then played the other bank: it got the amounts Bank B could open, plus the size, gas, event counts and timing of each transaction in the trade, and guessed "small" or "large".

<img src="data/pictures/4-guesses.png" width="560" alt="Twenty dots per row: with public balances the script guessed right 20 of 20 times for both banks, with private trades 12 and 13 of 20">

| 20 scored trades per bank | Seller's bonds guessed right | Buyer's cash guessed right |
|---|---|---|
| Private DvP, Enygma Public testnet pilot | **12 of 20** | **13 of 20** |
| Separate trades with ordinary public balances, on [a small test contract of mine](contracts/PublicDvp.sol) | 20 of 20 | 20 of 20 |

Pure chance gives 10 of 20, and 6 to 14 is the 95% chance range. So the private trades told the script no more than luck would, and the public trades gave the balance away every time.

Five more results:

- **Who can open the messages.** 336 sealed messages from the 28 trades, each tried with three keys. Bank B's key opened what it was offered, what it had to pay, where to pay, and its own change. Bank A's change opened only with Bank A's key. An uninvolved Bank C opened none.
- **Trying every amount.** Bank B knows how a balance is hashed, so in the last trade I let it try all 600,001 amounts from 0.00 to 6,000.00 with the six salts it was given and with none: 4,200,007 tries, no match. With Bank A's own salt, the same search found the 35.55 bonds Bank A had left.
- **The size of a trade.** [1 bond](https://testnet-explorer.rayls.com/tx/0xcde0cfa97a716a48b8a8fef56f3f6de1fa95d31d0b4d3c2683342278748f129a), 10 bonds or [4,000 bonds](https://testnet-explorer.rayls.com/tx/0x62d85d214a5971edbf455e16bfd8b7ea5818f83c4e3aa5869c860af3f2051766): every offer took 12,036 bytes and every acceptance 5,060.
- **A closed bank network.** On a local four-bank Rayls Private Network, the Hub that every member reads never showed the bonds traded, the cash paid, Bank B's cash deposit or what was left, in 4 trades out of 4. In one of the four I also asked the network operator's audit service, and it read both sides.
- **Another design.** In 200 recent transfers of two encrypted stablecoins on Ethereum, the receiver was allowed to decrypt the amount every time and the sender's balance never.

## How does one trade hide the balance?

Trade 28, with its three transactions. Bank A held 45.55 test bonds and sold 10.

<img src="data/pictures/3-one-trade.png" width="560" alt="Three steps of trade 28: Bank A splits 45.55 bonds into 10 to sell and 35.55 to keep, offers the 10 with three sealed messages, and Bank B accepts in one transaction">

1. **Split** ([transaction](https://testnet-explorer.rayls.com/tx/0xce2c1a969361fea5b207102339aab9cd32b91630700e9e87ca0810b83630c69a)). Bank A's wallet cuts 45.55 bonds into 10 and 35.55. The chain stores each part as "a hash of its owner's spend key, a salt, the amount and the token" ([Rayls blog](https://www.rayls.com/blog/rayls-enygma-dvp-testnet?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)). Without the salt nobody can test a guess.
2. **Offer** ([transaction](https://testnet-explorer.rayls.com/tx/0x496bd84558bf851ad6f3cac31fd13202a644907f4549bfb78ec70e9f2521e271)). The 10 are locked. Three sealed messages open for Bank B: what it gets, what it pays, and the key to pay to. A zero-knowledge proof shows that the bonds are Bank A's and [unspent](https://docs.rayls.com/docs/how-enygma-public-works?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar).
3. **Accept** ([transaction](https://testnet-explorer.rayls.com/tx/0xdfa0e71a51183e38f702a63aca1d7a257d13d4fbe0dee097686c5e3792cbf1c6)). "A single onchain call spends both sides and creates the new balances for each of them" ([Rayls blog](https://www.rayls.com/blog/rayls-enygma-dvp-testnet?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)). Both legs settle, or neither does.

The 35.55 stays in a note that Bank A can open and Bank B can't. For a payment, Rayls' docs say the change note is "encrypted to its owner's view key" and "Only the owner and the auditor can open it" ([docs](https://docs.rayls.com/docs/how-enygma-public-works?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)).

<img src="data/pictures/5-keys.png" width="560" alt="Of the 12 sealed messages in a trade, Bank B's key opens 5, Bank A's key opens the other 7 and Bank C's key opens none">

Bank B can still try to guess the number behind the hash. This is what came of it:

<img src="data/pictures/6-every-amount.png" width="560" alt="4,200,007 tries with what Bank B knows and no match; two controls found the 1,000 in cash Bank B paid and, with Bank A's own secret number, the 35.55 bonds">

## Who can read a trade on Rayls?

"Tested" is my own check, "docs" is what Rayls documents.

| Who is looking | Trade terms | What Bank A has left | How I know |
|---|---|---|---|
| Bank B, the other side | Yes: assets, amounts, deadline and who made the offer | No. It learns Bank A has at least what it offers | Tested on testnet |
| Bank C, an uninvolved bank | No | No | Tested on testnet and on a local Private Network |
| The public (Enygma Public) | "That a DvP was offered, its deadline, and that it later settled, was edited or was taken back" | No | [Rayls blog](https://www.rayls.com/blog/rayls-enygma-dvp-testnet?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar), tested |
| Other members of a Private Network | They see that a swap happened, not the amounts | No, but they see what each bank issues, and they saw the bond deposit in my runs | [Privacy](https://docs.rayls.com/docs/enygma-privacy-and-auditing?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar) and [DvP](https://docs.rayls.com/docs/enygma-private-dvp?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar) docs, tested locally |
| Designated auditor (Enygma Public) | Yes, all of it | Yes | [Rayls blog](https://www.rayls.com/blog/rayls-enygma-dvp-testnet?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar) and [docs](https://docs.rayls.com/docs/enygma-public-who-sees-what?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar) |
| Network operator (Private Network) | Yes, all of it | "Only what crosses the Hub" | [Docs](https://docs.rayls.com/docs/enygma-privacy-and-auditing?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar), terms tested once locally |

Enygma Public is a testnet pilot. On it, the Rayls Foundation holds the auditor key.

This is what the four local Private Networks showed. I searched every transaction and event on the shared Hub for the exact amounts:

<img src="data/pictures/8-hub.png" width="560" alt="The shared Hub showed what each bank issued and the bond deposit; the cash deposit, the bonds traded, the cash paid and what was left were searched for and not found in 4 of 4 trades. The operator's audit service read the deposits, the bonds traded and the cash paid">

## What do the other bank and the public still learn?

- Bank B knows Bank A had at least 10 bonds. After 28 trades it knows it bought 280 bonds in total, and nothing about the rest: Bank A's real balance moved between 41.01 and 5,983.06.
- Moving tokens in and out of the shielded balance is public. It shows the address, the token and the amount ([docs](https://docs.rayls.com/docs/enygma-public-who-sees-what?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)). A bank that shields an amount and trades straight away gives a good first guess.
- On a Private Network, members see "the amount and the participant of every mint and burn" ([docs](https://docs.rayls.com/docs/enygma-privacy-and-auditing?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)). My search found those numbers, and the bonds Bank A put into DvP. The docs also describe visible NFT deposits and withdrawals ([docs](https://docs.rayls.com/docs/enygma-private-dvp?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)).
- If members of a Private Network must not learn each other's activity, the docs say to "plan for at least four participants" ([docs](https://docs.rayls.com/docs/enygma-privacy-and-auditing?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)).

## What happens when the trade doesn't go to plan?

One run each, on the same testnet, except two that I set up again and repeated: the price change, and the 4,000-bond trade (`PLAN-ADDENDUM-4.md`).

- **Bank A changes its mind.** It [took the offer back](https://testnet-explorer.rayls.com/tx/0xb4eba84c04c03324a3b42e79c7a4298d569b09b9594528a9994d9210821f23b8) before Bank B accepted and had all its bonds again. When Bank B tried to accept afterwards, the contract refused.
- **Nobody accepts.** After the deadline the app refused Bank B, and so did the contract when my script skipped the app's check. Bank A [got its bonds back](https://testnet-explorer.rayls.com/tx/0x184465df2e45d456271203403ddbf1dc9395c56970d95b4235dd83842d1b2de6) and Bank B had paid nothing.
- **Bank B can't pay.** Its app stopped the acceptance, and on Bank A's side the offer simply stayed open. So Bank A didn't learn that Bank B was short.
- **Bank A lowers the price.** [New price](https://testnet-explorer.rayls.com/tx/0xe99524449a537e6fd1aa4353aa5679dbe8dcee200759aad928382826ad607a86), [paid once](https://testnet-explorer.rayls.com/tx/0x3c11028b7e1673d55ef80717796757164ac13d55a3739a6b732296496531a6b2). The contract refused the old terms, and it refused a second acceptance.

## How do Canton, Paladin, Prividium, Zama and Rayls compare?

If you sell 10 bonds out of 45.55, the other 35.55 come back to you as a new entry. Whoever can open that entry sees what you have left. So I looked for one thing in each design: who can open the change?

| Design | Status, 23 December 2026 | Who else can open what you have left | How I know |
|---|---|---|---|
| Canton (each party sees its own share) | Live. DTCC's tokenization service, [launched on 28 October 2026](https://www.dtcc.com/press-releases/2026/dtcc-tokenization-service-goes-live), is integrated with it | [Your validator](https://docs.canton.network/appdev/deep-dives/privacy-model) and the token's registry. In version 1 of the token standard, sender, receiver and executor "see all consequences of the settlement", and to show a receiver a transfer event "one would also have to show them the input holding pre-split". Version 2, approved on 12 June 2026, gives tokens finer control | [CIP-0112](https://github.com/canton-foundation/cips/blob/9024f6398a2d5255eb169aa861c791766429bf84/cip-0112/cip-0112.md), [docs](https://docs.canton.network/overview/understand/use-cases) |
| Paladin, Noto tokens (a notary checks each move) | In the prototype of Project Agorá. Agorá ran a [real-value test](https://www.bis.org/project/agora) of about CHF 800,000 in July 2026, "not designed to test the privacy properties" ([SUERF](https://www.suerf.org/publications/suerf-policy-notes-and-briefs/privacy-in-wholesale-cross-border-payments-assessing-project-agora/)) | The notary. The change isn't sent to the receiver | [Code](https://github.com/LFDT-Paladin/paladin/blob/67b3c0cf35193a4baa56995d4d843f531d35beb9/domains/noto/internal/noto/handler_transfer_common.go#L69-L87), [SUERF](https://www.suerf.org/publications/suerf-policy-notes-and-briefs/privacy-in-wholesale-cross-border-payments-assessing-project-agora/) |
| ZKsync Prividium (one operator runs the chain) | Live. [Prividium Connect](https://prividium.com/newsroom/introducing-prividium-connect) launched on mainnet on 10 November 2026 | The operator, which "can still read every balance" on its chain ([Quant](https://quant.network/perspectives/what-privacy-really-means-for-tokenised-money/)). Counterparties get what the trade needs, "while other balances, positions and client records remain private" | [ZKsync](https://prividium.com/newsroom/introducing-prividium-connect), [docs](https://docs.prividium.com/getting-started/introduction/access-model) |
| ERC-7984 tokens on Zama (encrypted balances) | [Live on Ethereum](https://www.zama.org/post/erc-7984-the-confidential-token-standard-explained) | An [observer](https://github.com/OpenZeppelin/openzeppelin-confidential-contracts/blob/9e108ffcb611f24d706c1785cf943936f0ad775c/contracts/token/ERC7984/extensions/ERC7984ObserverAccess.sol), if the owner names one. A group of nodes does the decrypting: "Nobody, unless enough trustees collude" ([Quant](https://quant.network/perspectives/what-privacy-really-means-for-tokenised-money/)) | [Code](https://github.com/OpenZeppelin/openzeppelin-confidential-contracts/blob/9e108ffcb611f24d706c1785cf943936f0ad775c/contracts/token/ERC7984/ERC7984.sol#L392-L413), checked on-chain (below) |
| CMTAT Confidential, Taurus (encrypted balances) | [Test networks and pilots](https://www.taurushq.com/security/privacy-enabled-tokenization/) | Observers the issuer registers | [Taurus](https://www.taurushq.com/security/privacy-enabled-tokenization/) |
| Paladin, Zeto tokens (zero-knowledge notes) | Open source | Nobody, in the code I read: each new note goes only to its owner | [Code](https://github.com/LFDT-Paladin/paladin/blob/67b3c0cf35193a4baa56995d4d843f531d35beb9/domains/zeto/internal/zeto/fungible/states.go#L62) |
| Rayls Private Network (zero-knowledge notes) | [In production](https://www.rayls.com/what-is-rayls?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar) | The network operator, for what crosses the Hub. A participant can't see "The other participants' messages and balances" | [Docs](https://docs.rayls.com/docs/enygma-privacy-and-auditing?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar); the operator's view of the terms tested locally |
| Rayls Enygma Public (zero-knowledge notes) | Testnet pilot | The [designated auditor](https://docs.rayls.com/docs/enygma-public-who-sees-what?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar) | [Docs](https://docs.rayls.com/docs/how-enygma-public-works?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar); tested that Bank B can't |
| Ordinary public token | Live | Everyone | Tested: 20 of 20 |

I read the code and specs on 23 December 2026 at pinned commits; I didn't run Canton, Paladin or Prividium. [Quant's overview](https://quant.network/perspectives/what-privacy-really-means-for-tokenised-money/) of 6 November 2026 sorts such schemes by where the trust sits, and puts Rayls Enygma next to Aztec, Zeto and Zcash, under mathematics. It doesn't mention the designated auditor.

Atomic doesn't mean private, by the way. Solana's [DvP program](https://solana.com/developers/docs/defi/dvp-program) settles both legs in one transaction on mainnet, and its docs say "[A trade settled onchain is public by default](https://solana.com/developers/docs/defi/confidential-settlement)", then list ways to hide parts of it.

**Which one fits?** If every bank already runs a Canton validator, Canton is the short road. If a trusted issuer should approve each move, Paladin's Noto does that. If one operator runs the platform for its own clients, look at Prividium. If the asset has to live on Ethereum and public addresses are fine, look at ERC-7984. If the banks compete, want zero-knowledge proofs to hide their balances from each other, and need a designated auditor or network operator who can read the trades, that is the case Rayls is built for. This is my reading, not a ranking.

## The same question on two live encrypted tokens

Encrypted tokens on Ethereum keep a public [access list](https://etherscan.io/address/0xcA2E8f1F656CD25C01F05d0b243Ab1ecd4a8ffb6) that says who may decrypt which number. So the question can be asked without sending anything. The plan is in `PLAN-ADDENDUM-5.md`, the script in `src/encrypted.mjs`. I took the latest 100 transfers each of [confidential USDT](https://etherscan.io/address/0xAe0207C757Aa2B4019Ad96edD0092ddc63EF0c50) and [confidential USDC](https://etherscan.io/address/0xe978F22157048E5DB8E5d07971376e86671672B2) between two different holders.

| May this account decrypt it? | Block [26,695,787](https://etherscan.io/block/26695787), 23 December 2026, 21:33 UTC |
|---|---|
| The receiver, the amount it got | 200 of 200 |
| The receiver, the sender's balance at that block | 0 of 200 |
| The sender, its own balance (control) | 200 of 200 |
| An uninvolved holder, either one (control) | 0 of 200 |

The 200 transfers sit in 69 transactions. A second reading of the same 200 transfers, half an hour later at block 26,695,935, gave the same answers. These were payments, not DvP trades, the addresses of both sides are public, and I read direct permissions, not delegated ones.

## Is private settlement between banks in production?

Rayls says Enygma in a Private Network is "in production" and "settles privately between banks' Sovereign chains" ([what is Rayls](https://www.rayls.com/what-is-rayls?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)). It names Núclea, Brazil's largest payment market infrastructure, on Rayls since June 2024 with around 40,000 corporate receivables a month; the docs also list [XP Inc. and AmFi](https://docs.rayls.com/docs/rayls-high-level-architecture?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar). Rayls lists "DvP today" for Private Networks; these pages don't say which of the named institutions uses Enygma or DvP.

## Why banks care

A policy note of 10 September 2026 by Jan Camenisch (Category Labs) and Thomas Moser (Swiss National Bank) says wholesale payment flows can reveal a bank's "underlying clients, or liquidity positions", and that such risks are "amplified on DLT platforms shared by competing institutions" ([SUERF](https://www.suerf.org/publications/suerf-policy-notes-and-briefs/privacy-in-wholesale-cross-border-payments-assessing-project-agora/)). A dealer who knows how many bonds you still have to sell can price against you.

## Seven questions to ask before you sign

1. After a trade, who can open what I have left?
2. Who holds that key, and can it move funds?
3. Does the public record change with the size of the trade?
4. Which steps are public: issuing, deposits, withdrawals?
5. If the other side never accepts, who can take the asset back, and when?
6. If the other side can't pay, what do I learn about it?
7. Can I check all this with my own keys on a test network first?

My answers for Rayls after these tests:

1. You, and the designated auditor (Enygma Public) or the network operator (Private Network, for what crosses the Hub). Not the other bank.
2. The Rayls Foundation on this pilot, the operator on a Private Network. They can read, not move funds ([docs](https://docs.rayls.com/docs/enygma-public-who-sees-what?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)); a Private Network operator can also freeze a token for a participant ([docs](https://docs.rayls.com/docs/enygma-privacy-and-auditing?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)).
3. Not in my trades: 1 bond or 4,000, the transactions had the same size.
4. On Enygma Public, moving tokens into and out of the shielded balance. On a Private Network, issuing, and NFT deposits and withdrawals ([docs](https://docs.rayls.com/docs/enygma-private-dvp?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)); my bond deposit showed too.
5. On Enygma Public, only the bank that offered can take it back early. After the deadline "anyone can return the note, but only to her" ([Rayls blog](https://www.rayls.com/blog/rayls-enygma-dvp-testnet?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)). On a Private Network, either side can cancel a pending swap ([docs](https://docs.rayls.com/docs/enygma-private-dvp?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)).
6. Nothing, in my test. The offer stayed open.
7. Yes. The Enygma Public testnet is open, and the scripts I used are in this repo.

## FAQ

**Can the other bank see my balance in an on-chain DvP?** With public token balances, yes: anyone can read it. In my private test trades on Rayls, the other bank opened the terms and its own change, and nothing about what was left.

**What is atomic DvP?** Delivery versus payment in one step: the asset and the cash move together, or neither moves.

**Can an auditor still check the trades?** Yes. On Rayls, balances are shielded from the public and from the other bank, not from the designated auditor (Enygma Public) or the network operator (Private Networks).

**How long does an offer stay open?** On Enygma Public, a day by default. The bank that offers can pick any deadline at least ten minutes away, or none ([Rayls blog](https://www.rayls.com/blog/rayls-enygma-dvp-testnet?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)).

**Which assets can two banks swap on a Private Network?** An Enygma token against an ERC-721 or a fungible ERC-1155 token ([docs](https://docs.rayls.com/docs/enygma-private-dvp?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)).

**Is this live?** Enygma Public is a testnet pilot with test tokens. Rayls Private Networks are the version for closed groups of banks; I ran one locally with the official tools.

## Check it yourself

Everything is in this repo. A hash of the plan, the scripts and the hidden coins went on the Rayls testnet [before round 1](https://testnet-explorer.rayls.com/tx/0xc6d2e7fb12261bb72e8789d252adf413d983da587e0292ee9d453a5e27f38742) (21 December 2026, 22:54:24 UTC). The guesses were [committed](https://github.com/smolderar/bank-dvp-balance-check/commit/48c23dbd417171479ef04b005d2fa36b97d308ac) at 05:57 UTC on 22 December, and the coins were [opened](https://github.com/smolderar/bank-dvp-balance-check/commit/87ef0b462387267418650c15ae5b5ecb2cfa87f4) after that.

```
npm install
npx playwright install chromium   # only for the full check and the pictures
node src/check.mjs offline   # re-derives every score from the saved rounds
node src/check.mjs           # also re-reads every transaction from the testnet
node src/check-local.mjs     # the local Private Network runs
```

The last full run on a fresh GitHub runner passed 43 of 43 checks (22 December 2026, 08:16 UTC); the check of the local networks passed 14 of 14. `src/tamper.mjs` changes copies of the results on purpose; the checker caught all 7 changed copies.

| Claim | File |
|---|---|
| Scores, coins, second look at every clue | `data/guesses.json`, `data/reveal.json` |
| All clues together | `data/together.json` |
| What each key opens | `data/rounds/R01.json` to `R28.json`, `data/view-keys.json` |
| What each opened message says | `data/notes.json` |
| Trying every amount | `data/match.json` |
| Trades that don't go to plan | `data/stress.json` |
| Two live encrypted tokens | `data/encrypted-1.json`, `data/encrypted-2.json` |
| Local Private Network, member and operator view | `local/run-1` to `run-3`, `local/operator-view` |
| Plan and its additions | `PLAN.md`, `PLAN-ADDENDUM.md` to `-5.md`, `local/PLAN-LOCAL.md` |
| Pictures | `data/pictures`, drawn by `src/figure.mjs` |

## Scope

- Test tokens on a public testnet, and throwaway local networks. All banks are my own test accounts, run by script.
- "Settled" here means that both test tokens moved in one transaction, not legal settlement.
- The coin test covers one trade size and two balance ranges per bank. It shows that this script found no clue, with planted clues as a control; it is not a security proof or an audit.
- With clues planted on purpose, the script caught one extra byte of data and a 100,000 gas difference. It missed 1,000 and 10,000 gas, because gas varies more than that from trade to trade.
- For Bank A, the clue the script picked in practice gave the same answer in all 20 scored rounds. So I also tried every clue over all 28 rounds, one by one and all together. Neither did better than reshuffled coins.
- Rounds 8 to 22 and 24 to 28 ran with a revised set-up script after two stops; `PLAN-ADDENDUM-2.md` says what changed and why.
- This is about what the other bank can read, not about the proof system. Rayls says it "is moving Enygma's proofs off BN254 and will share an update in early 2027" ([editor's note, 7 December 2026](https://www.rayls.com/blog/rayls-enygma-dvp-testnet?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)).
- The auditor's view on Enygma Public comes from the Rayls blog and docs. I tested the operator's view on a local Private Network only.

## Sources

Read between 21 and 23 December 2026. The full list with quotes is in [SOURCES.md](SOURCES.md).

- [DvP on the Rayls Enygma Public testnet](https://www.rayls.com/blog/rayls-enygma-dvp-testnet?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar), Rayls, 27 November 2026; [What is Rayls](https://www.rayls.com/what-is-rayls?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar), 23 December 2026
- [How Enygma Public works](https://docs.rayls.com/docs/how-enygma-public-works?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar), [Who sees what in Enygma Public](https://docs.rayls.com/docs/enygma-public-who-sees-what?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar), [Private DvP with Enygma](https://docs.rayls.com/docs/enygma-private-dvp?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar), [Privacy and auditing](https://docs.rayls.com/docs/enygma-privacy-and-auditing?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar), Rayls docs
- [Use cases](https://docs.canton.network/overview/understand/use-cases) and [privacy model](https://docs.canton.network/appdev/deep-dives/privacy-model), Canton docs; [CIP-0112](https://github.com/canton-foundation/cips/blob/9024f6398a2d5255eb169aa861c791766429bf84/cip-0112/cip-0112.md), Canton token standard version 2, 12 June 2026
- [Tokenization service goes live](https://www.dtcc.com/press-releases/2026/dtcc-tokenization-service-goes-live), DTCC, 28 October 2026
- [Noto](https://lf-decentralized-trust-labs.github.io/paladin/head/architecture/noto) and [Zeto](https://lf-decentralized-trust-labs.github.io/paladin/head/architecture/zeto), Paladin docs; [Project Agorá](https://www.bis.org/project/agora), BIS
- [Prividium Connect](https://prividium.com/newsroom/introducing-prividium-connect), ZKsync, 10 November 2026; [Prividium access model](https://docs.prividium.com/getting-started/introduction/access-model)
- [ERC-7984, the confidential token standard](https://www.zama.org/post/erc-7984-the-confidential-token-standard-explained), Zama, 17 February 2026; [OpenZeppelin's code](https://github.com/OpenZeppelin/openzeppelin-confidential-contracts/blob/9e108ffcb611f24d706c1785cf943936f0ad775c/contracts/token/ERC7984/ERC7984.sol#L392-L413)
- [Privacy-enabled tokenization](https://www.taurushq.com/security/privacy-enabled-tokenization/), Taurus
- [DvP program](https://solana.com/developers/docs/defi/dvp-program) and [confidential settlement](https://solana.com/developers/docs/defi/confidential-settlement), Solana docs
- [What privacy really means for tokenised money](https://quant.network/perspectives/what-privacy-really-means-for-tokenised-money/), Quant, 6 November 2026
- [Privacy in wholesale cross-border payments](https://www.suerf.org/publications/suerf-policy-notes-and-briefs/privacy-in-wholesale-cross-border-payments-assessing-project-agora/), SUERF Policy Note 420, 10 September 2026

Rayls: [rayls.com](https://www.rayls.com/?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar). Try the trade yourself on the [Enygma Public testnet](https://enygma-testnet.rayls.com/?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar).

I'm part of The Rail, the Rayls community program, which rewards contributions.
