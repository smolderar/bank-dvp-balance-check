# How can two banks settle tokenized assets on-chain without revealing their balances to each other?

Two banks can settle tokenized assets on-chain without revealing their balances to each other by swapping both sides in one atomic trade (delivery versus payment, or DvP) on a network that shares the terms of the trade but not the balances. Canton, Paladin, ZKsync Prividium and Rayls each offer that in their own way; in my test trades on local networks of Canton and Paladin and on Rayls' [Enygma Public testnet pilot](https://docs.rayls.com/docs/try-enygma-public-on-testnet?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar), the other bank could read the terms, but not what the seller had left. By design, someone else usually can: the token's issuer on Canton, the notary for Paladin's Noto tokens, the chain's operator on Prividium, and on Enygma Public the designated auditor, according to [Rayls](https://www.rayls.com/blog/rayls-enygma-dvp-testnet?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar).

Most pages I read say what the public can see. I wanted to know what the *other bank* can see, so I tested that on Rayls on 21 and 22 December 2026 (UTC), and on Canton and Paladin on 24 December. This page has the answer, the data and the scripts.

The same answer is also an [article with pictures](https://medium.com/@halfgamerar/how-can-two-banks-settle-tokenized-assets-on-chain-without-revealing-their-balances-to-each-other-d5d9569d015f) and a [video of four and a half minutes](https://www.youtube.com/watch?v=XmfcJnYJAso).

## What I found

I made two test banks trade 10 test bonds for 1,000 test cash, 28 times: 8 trades for practice, then 20 that count. Before each trade a hidden coin decided whether a bank held a small balance or one about 100 times larger. A script then played the other bank: it got the amounts Bank B could open, plus the size, gas, event counts and timing of each transaction in the trade, and guessed "small" or "large".

<img src="data/pictures/4-guesses.png" width="560" alt="Twenty dots per row: with public balances the script guessed right 20 of 20 times for both banks, with private trades 12 and 13 of 20">

| 20 scored trades per bank | Seller's bonds guessed right | Buyer's cash guessed right |
|---|---|---|
| Private DvP, Enygma Public testnet pilot | **12 of 20** | **13 of 20** |
| Separate trades with ordinary public balances, on [a small test contract of mine](contracts/PublicDvp.sol) | 20 of 20 | 20 of 20 |

Pure chance gives 10 of 20, and 6 to 14 is the 95% chance range. For the seller's private bonds the script answered "small" all 20 times, so its 12 hits are the 12 trades with a small balance. The private trades told the script no more than luck would, and the public trades gave the balance away every time.

### The same test on Canton and Paladin

<img src="data/pictures/10-other-networks.png" width="560" alt="Table. How often each reader guessed a hidden balance right. Ordinary public token: the other bank 20 of 20. Canton, token standard version 1: the other bank 26 of 60, the token's issuer 60 of 60. Canton, version 2: the other bank 37 of 60, the token's issuer 60 of 60. Paladin, Noto bonds: the other bank 30 of 60, the notary 60 of 60. Paladin, Zeto cash: the other bank 25 of 60, the trade told nobody else. Rayls Enygma Public: the other bank 12 of 20; the designated auditor can read it (docs).">

On local networks, the script read as each node in turn, with the numbers in everything the network sent to it during the trade (identifiers and clock times left out). 40 trades each on Canton's token standard version 1, on version 2 and with Paladin's atomic swap, in three runs on fresh machines: 360 trades. 20 trades of each set of 40 were practice and 20 were scored, so every guess below is out of 60. A coin flip gets 30, and 22 to 38 is the 95% range.

| Balance of | The other bank guessed right | Found on its node | Who else could read it |
|---|---|---|---|
| Canton, standard version 1, the seller | 26 of 60 | 0 of 120 | The token's issuer: 60 of 60, found after 120 of 120 trades |
| Canton, standard version 1, the buyer | 29 of 60 | 0 of 120 | The token's issuer: 60 of 60, found after 120 of 120 trades |
| Canton, standard version 2, the seller | 37 of 60 | 0 of 120 | The token's issuer: 60 of 60, found after 120 of 120 trades |
| Canton, standard version 2, the buyer | 34 of 60 | 0 of 120 | The token's issuer: 60 of 60, found after 120 of 120 trades |
| Paladin, the seller of Noto bonds | 30 of 60 | 0 of 120 | The notary, here also the issuer: 60 of 60, found after 120 of 120 trades |
| Paladin, the buyer with Zeto cash | 25 of 60 | 0 of 120 | Nobody: the issuer got nothing about the cash in the trade and guessed 26 of 60 |

"Found" means that a search went through what the node holds after all trades (every transaction Canton's node API shows, or a dump of Paladin's whole database) and found what the bank had left. Amounts that were never used were never found.

Why the other bank gets nothing on Canton, even with version 1: the seller first sets exactly 10 bonds aside, and its node, the issuer's and the venue's get that step, the buyer's doesn't. The venue sees the 10 and not the rest. On Paladin the notary also gets the remainder of a Noto trade; a Zeto remainder went only to its owner.

The trading venue on Canton guessed 30 to 37 of 60, somebody who only reads Paladin's public transactions 31 and 32 of 60, and Canton sent the uninvolved bank nothing. One thing to know if you open the data: the database of Paladin's issuer does hold 112 of the 120 amounts of Zeto cash that were left, and all 120 from before the trades, but from my set-up, not from a trade. Between two rounds Bank B hands its test cash back to the issuer, and the issuer hands out the next amount.

After trial rounds with other coins I had planned one run, and I repeated it for good measure.

In run 2, two readers got 15 of 20: the other bank on Canton's version 2, and somebody who only reads Paladin's public transactions. For a score of 15 to 17 the plan asks for 20 more rounds, so there is a third run, in which those two got 8 and 7. The first 15 has a simple reason: the clue the script had picked made it answer "large" 20 times out of 20, and 15 of the 20 coins were large.

A second look at every clue over all 120 rounds is in [`data/networks-every-clue.json`](https://github.com/smolderar/bank-dvp-balance-check/blob/2effbab00ef513a76398fc0dbcfda95bdd29a841/data/networks-every-clue.json): for the 11 readers who were given the balance, one clue sorts every round. For the other 13, reshuffled coins did as well as the best clue 4.5% to 99.3% of the time. The 4.5% is the trading venue on Canton's version 1, not the other bank; with 13 readers, one that low is no surprise.

### What happens when a trade on Canton or Paladin goes wrong?

The coin test always plays the same good trade. So I also played 99 trades and attempts, most of which go wrong or look odd: eleven situations three times each on Canton's standard version 1, version 2 and Paladin, with random balances ([plan](https://github.com/smolderar/bank-dvp-balance-check/blob/73dcde4c913034512536b66e261b848953a91e06/PLAN-ADDENDUM-7.md), locked with a [hash on the Rayls testnet](https://testnet-explorer.rayls.com/tx/0xb7553fe2e2fce91b04a1a1e9929d2edff122cc15e0838501b0a39aeb82d12057) before the run). The other bank's node held none of the balances, neither in the records of a situation nor in the whole node at the end. What the search of the whole node leaves out is under Scope.

| Situation | What happened |
|---|---|
| Bank A sells 1 bond, 4,000 bonds or everything it has, or holds its bonds in five pieces | Settled. Bank B's node got the same kinds of records as in a normal trade |
| Bank A buys instead of selling, or the banks pay each other straight from a larger holding | Settled. The receiver's node got the payment, not what was left |
| Bank A takes its bonds back before the settlement (on Paladin, before handing them to the swap contract) | It had all of them again, and settling after that was refused |
| The deadline passes (Canton; Paladin's swap has none) | The late settlement was refused, and both banks took their tokens back |
| Bank B holds 300 to 500 and owes 1,000 | Refused on Bank B's own node. Bank A's node got nothing from that try. On Canton's version 2 the venue's node got Bank B's step for receiving the bonds, not its balance |
| The price drops to 900 | The old terms were refused, the new trade settled |
| Somebody settles too early, or twice | Refused |
| The other bank tries every amount from 0.00 to 6,000.00 against the hashes on Paladin's public chain, with every secret number it was given | 18,000,030 tries in 3 trades, no match. With the owner's own secret number the search found the amount each time |

Paladin's public chain does show some things, for example how many entries a trade uses. A normal trade took 10,620 bytes of calls and events, for 1, 10 or 4,000 bonds. With nothing left over it was 64 bytes shorter, with five pieces 256 bytes longer. The amounts don't show. I didn't play these two cases on Enygma Public.

### What else could each bank read?

- **Who can open the messages.** 336 sealed messages from the 28 trades, each tried with three keys. Bank B's key opened what it was offered, what it had to pay, where to pay, and its own change. Bank A's change opened only with Bank A's key. An uninvolved Bank C opened none.
- **Trying every amount.** Bank B knows how a balance is hashed, so in the last trade I let it try all 600,001 amounts from 0.00 to 6,000.00 with the six salts it was given and with none: 4,200,007 tries, no match. With Bank A's own salt, the same search found the 35.55 bonds Bank A had left.
- **The size of a trade.** [1 bond](https://testnet-explorer.rayls.com/tx/0xcde0cfa97a716a48b8a8fef56f3f6de1fa95d31d0b4d3c2683342278748f129a), 10 bonds or [4,000 bonds](https://testnet-explorer.rayls.com/tx/0x62d85d214a5971edbf455e16bfd8b7ea5818f83c4e3aa5869c860af3f2051766): every offer took 12,036 bytes and every acceptance 5,060.
- **A closed bank network.** On a local four-bank Rayls Private Network (22 December 2026), the Hub that every member reads never showed the bonds traded, the cash paid, Bank B's cash deposit or what was left on deposit, in 4 trades out of 4. It did show what each bank had issued and the bond deposit, so Bank B could subtract what it bought and work out what was left (Bank A made no other deposit, trade or withdrawal of that bond). In one of the four I also asked the network operator's audit service, and it read both sides.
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
| Bank B, the other side | Yes: assets, amounts, deadline and who made the offer | Not on Enygma Public; it learns Bank A has at least what it offers. On a Private Network it can estimate it from a visible issue or deposit | Tested on testnet and on a local Private Network |
| Bank C, an uninvolved bank | No | No | Tested on testnet and on a local Private Network |
| The public (Enygma Public) | "That a DvP was offered, its deadline, and that it later settled, was edited or was taken back" | No | [Rayls blog](https://www.rayls.com/blog/rayls-enygma-dvp-testnet?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar), tested |
| Other members of a Private Network | They see that a swap happened, the token, the time and up to six participants, not the amounts | No, but they see what each bank issues, and they saw the bond deposit in my runs | [Privacy](https://docs.rayls.com/docs/enygma-privacy-and-auditing?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar) and [DvP](https://docs.rayls.com/docs/enygma-private-dvp?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar) docs, tested locally |
| Designated auditor (Enygma Public) | Yes, all of it | Yes | [Rayls blog](https://www.rayls.com/blog/rayls-enygma-dvp-testnet?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar) and [docs](https://docs.rayls.com/docs/enygma-public-who-sees-what?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar) |
| Network operator (Private Network) | Yes, all of it | "Only what crosses the Hub" | [Docs](https://docs.rayls.com/docs/enygma-privacy-and-auditing?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar), terms tested once locally |

Enygma Public is a testnet pilot. On it, [the Rayls Foundation holds the auditor key](https://www.rayls.com/blog/rayls-enygma-dvp-testnet?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar).

This is what the four local Private Networks showed. I searched every transaction and event on the shared Hub for the exact amounts:

<img src="data/pictures/8-hub.png" width="560" alt="The shared Hub showed what each bank issued and the bond deposit; the cash deposit, the bonds traded, the cash paid and what was left on deposit were searched for and not found in 4 of 4 trades. The operator's audit service read the deposits, the bonds traded and the cash paid">

## What do the other bank and the public still learn?

- Bank B knows Bank A had at least 10 bonds. After 28 trades it knows it bought 280 bonds in total, and nothing about the rest: Bank A's real balance moved between 41.01 and 5,983.06.
- Moving tokens in and out of the shielded balance is public. It shows the address, the token and the amount ([docs](https://docs.rayls.com/docs/enygma-public-who-sees-what?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)). A bank that shields an amount and trades straight away gives a good first guess.
- On a Private Network, members see "the amount and the participant of every mint and burn" ([docs](https://docs.rayls.com/docs/enygma-privacy-and-auditing?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)). My search found those numbers, and the bonds Bank A put into DvP. The docs also describe visible NFT deposits and withdrawals ([docs](https://docs.rayls.com/docs/enygma-private-dvp?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)).
- In Enygma DvP on a Rayls Private Network, the amount traded in a swap stays hidden, while ERC-1155 deposit and [withdrawal](https://github.com/raylsnetwork/rayls-sovereign-contracts/blob/ed8863885c8ed5d5d317d47a34c063907192687a/src/rayls-protocol/Enygma/Enygma-DVP/Erc1155CoinVault.sol#L284) amounts are visible on the Hub. Treat the amount you deposit as public: depositing more than you sell lets the buyer estimate what's left, and depositing the exact amount can reveal the trade size.
- If members of a Private Network must not learn each other's activity, the docs say to "plan for at least four participants" ([docs](https://docs.rayls.com/docs/enygma-privacy-and-auditing?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)).

## What happens when the trade doesn't go to plan?

One run each, on the same testnet, except two that I set up again and repeated: the price change, and the 4,000-bond trade (`PLAN-ADDENDUM-4.md`).

- **Bank A changes its mind.** It [took the offer back](https://testnet-explorer.rayls.com/tx/0xb4eba84c04c03324a3b42e79c7a4298d569b09b9594528a9994d9210821f23b8) before Bank B accepted and had all its bonds again. When Bank B tried to accept afterwards, the contract refused.
- **Nobody accepts.** After the deadline the app refused Bank B, and so did the contract when my script skipped the app's check. Bank A [got its bonds back](https://testnet-explorer.rayls.com/tx/0x184465df2e45d456271203403ddbf1dc9395c56970d95b4235dd83842d1b2de6) and Bank B had paid nothing.
- **Bank B can't pay.** Its app stopped the acceptance, and on Bank A's side the offer simply stayed open. So Bank A didn't learn that Bank B was short.
- **Bank A lowers the price.** [New price](https://testnet-explorer.rayls.com/tx/0xe99524449a537e6fd1aa4353aa5679dbe8dcee200759aad928382826ad607a86), [paid once](https://testnet-explorer.rayls.com/tx/0x3c11028b7e1673d55ef80717796757164ac13d55a3739a6b732296496531a6b2). The contract refused the old terms, and it refused a second acceptance.

## How do Canton, Paladin, Prividium, Zama and Rayls compare?

If you sell 10 bonds out of 45.55, the other 35.55 come back to you as a new entry. Whoever can open that entry sees what you have left. So I looked for one thing in each design: who can open the change?

| Design | Status, 24 December 2026 | Who else can open what you have left | How I know |
|---|---|---|---|
| Canton (each party sees its own share) | Live. DTCC's tokenization service, [launched on 28 October 2026](https://www.dtcc.com/press-releases/2026/dtcc-tokenization-service-goes-live), is integrated with it | [Your validator](https://docs.canton.network/appdev/deep-dives/privacy-model) and the registry of the token's issuer. In version 1 of the token standard, sender, receiver and executor "see all consequences of the settlement"; version 2, approved on 12 June 2026, gives tokens finer control. In my test neither version sent the change to the other bank | [CIP-0112](https://github.com/canton-foundation/cips/blob/9024f6398a2d5255eb169aa861c791766429bf84/cip-0112/cip-0112.md), [docs](https://docs.canton.network/overview/understand/use-cases), tested locally |
| Paladin, Noto tokens (a notary checks each move) | In the prototype of Project Agorá. Agorá ran a [real-value test](https://www.bis.org/project/agora) of about CHF 800,000 in July 2026, "not designed to test the privacy properties" ([SUERF](https://www.suerf.org/publications/suerf-policy-notes-and-briefs/privacy-in-wholesale-cross-border-payments-assessing-project-agora/)) | The notary. The change isn't sent to the receiver | [Code](https://github.com/LFDT-Paladin/paladin/blob/67b3c0cf35193a4baa56995d4d843f531d35beb9/domains/noto/internal/noto/handler_transfer_common.go#L69-L87), [SUERF](https://www.suerf.org/publications/suerf-policy-notes-and-briefs/privacy-in-wholesale-cross-border-payments-assessing-project-agora/), tested locally |
| ZKsync Prividium (one operator runs the chain) | Live. [Prividium Connect](https://prividium.com/newsroom/introducing-prividium-connect) launched on mainnet on 10 November 2026 | The operator, which "can still read every balance" on its chain ([Quant](https://quant.network/perspectives/what-privacy-really-means-for-tokenised-money/)). Counterparties get what the trade needs, "while other balances, positions and client records remain private" | [ZKsync](https://prividium.com/newsroom/introducing-prividium-connect), [docs](https://docs.prividium.com/getting-started/introduction/access-model) |
| ERC-7984 tokens on Zama (encrypted balances) | [Live on Ethereum](https://www.zama.org/post/erc-7984-the-confidential-token-standard-explained) | An [observer](https://github.com/OpenZeppelin/openzeppelin-confidential-contracts/blob/9e108ffcb611f24d706c1785cf943936f0ad775c/contracts/token/ERC7984/extensions/ERC7984ObserverAccess.sol), if the owner names one. A group of nodes does the decrypting: "Nobody, unless enough trustees collude" ([Quant](https://quant.network/perspectives/what-privacy-really-means-for-tokenised-money/)) | [Code](https://github.com/OpenZeppelin/openzeppelin-confidential-contracts/blob/9e108ffcb611f24d706c1785cf943936f0ad775c/contracts/token/ERC7984/ERC7984.sol#L392-L413), checked on-chain (below) |
| CMTAT Confidential, Taurus (encrypted balances) | [Test networks and pilots](https://www.taurushq.com/security/privacy-enabled-tokenization/) | Observers the issuer registers | [Taurus](https://www.taurushq.com/security/privacy-enabled-tokenization/) |
| Paladin, Zeto tokens (zero-knowledge notes) | Open source | Nobody, from the trade and in the code: each new note goes only to its owner | [Code](https://github.com/LFDT-Paladin/paladin/blob/67b3c0cf35193a4baa56995d4d843f531d35beb9/domains/zeto/internal/zeto/fungible/states.go#L62), tested locally |
| Rayls Private Network (zero-knowledge notes) | [In production](https://www.rayls.com/what-is-rayls?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar) | The network operator, for what crosses the Hub. A participant can't see "The other participants' messages and balances" | [Docs](https://docs.rayls.com/docs/enygma-privacy-and-auditing?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar); the operator's view of the terms tested locally |
| Rayls Enygma Public (zero-knowledge notes) | Testnet pilot | The [designated auditor](https://docs.rayls.com/docs/enygma-public-who-sees-what?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar) | [Docs](https://docs.rayls.com/docs/how-enygma-public-works?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar); tested that Bank B can't |
| Ordinary public token | Live | Everyone | Tested: 20 of 20 |

I read the code and specs on 23 December 2026 at pinned commits and ran Canton and Paladin on 24 December. I didn't run Prividium: the images for its local version need [a login from Matter Labs](https://github.com/matter-labs/local-prividium). [Quant's overview](https://quant.network/perspectives/what-privacy-really-means-for-tokenised-money/) of 6 November 2026 sorts such schemes by where the trust sits, and puts Rayls Enygma next to Aztec, Zeto and Zcash, under mathematics. It doesn't mention the designated auditor.

Atomic doesn't mean private, by the way. Solana's [DvP program](https://solana.com/developers/docs/defi/dvp-program) settles both legs in one transaction on mainnet, and its docs say "[A trade settled onchain is public by default](https://solana.com/developers/docs/defi/confidential-settlement)", then list ways to hide parts of it.

**Which one fits?** If every bank already runs a Canton validator, Canton is the short road. If a trusted notary should approve each move, for example the issuer, Paladin's Noto does that. If the trade should tell nobody else what you have left, look at Paladin's Zeto. If one operator runs the platform for its own clients, look at Prividium. If the asset has to live on Ethereum and public addresses are fine, look at ERC-7984. If the banks compete, want zero-knowledge proofs to hide their balances from each other, and need a designated auditor or network operator who can read the trades, that is the case Rayls is built for. This is my reading, not a ranking.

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

1. You, and the designated auditor (Enygma Public) or the network operator (Private Network, for what crosses the Hub). In my Enygma Public trades, not the other bank. On a Private Network, plan what you issue, and any ERC-1155 deposit, as visible to every member.
2. The Rayls Foundation on this pilot, the operator on a Private Network. They can read, not move funds ([docs](https://docs.rayls.com/docs/enygma-public-who-sees-what?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)); a Private Network operator can also freeze a token for a participant ([docs](https://docs.rayls.com/docs/enygma-privacy-and-auditing?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)).
3. Not in my trades: 1 bond or 4,000, the transactions had the same size.
4. On Enygma Public, moving tokens into and out of the shielded balance. On a Private Network, issuing, and NFT deposits and withdrawals ([docs](https://docs.rayls.com/docs/enygma-private-dvp?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)); my bond deposit showed too.
5. On Enygma Public, only the bank that offered can take it back early. After the deadline "anyone can return the note, but only to her" ([Rayls blog](https://www.rayls.com/blog/rayls-enygma-dvp-testnet?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)). On a Private Network, either side can cancel a pending swap ([docs](https://docs.rayls.com/docs/enygma-private-dvp?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)).
6. Nothing, in my test on Enygma Public. The offer stayed open.
7. Yes. The Enygma Public testnet is open, and the scripts I used are in this repo.

## FAQ

**Can the other bank see my balance in an on-chain DvP?** With public token balances, yes: anyone can read it. In my private test trades on Enygma Public and on local networks of Canton and Paladin, the other bank got the terms and its own change, and nothing about what was left. On a Rayls Private Network, members see what you issue and any ERC-1155 deposit, so the other bank can estimate what's left.

**What is atomic DvP?** Delivery versus payment in one step: the asset and the cash move together, or neither moves.

**Can an auditor still check the trades?** Yes. On Rayls, that is the designated auditor (Enygma Public) or the network operator (Private Networks). Balances are shielded from the public, not from them.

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
node src/check-networks.mjs  # Canton and Paladin
node src/check-stress-networks.mjs  # their stress tests
sha256sum -c data/SHA256SUMS.txt    # every evidence file is unchanged
```

To play the trades on Canton and Paladin yourself, follow `.github/workflows/networks.yml`: it downloads both networks, plays 120 trades and scores them in about 40 minutes on a free GitHub runner. `.github/workflows/stress-networks.yml` plays the stress tests in about 75 minutes. Both first lock the plan on the Rayls testnet, so they need a funded testnet key as the secret `TESTNET_SENDER_KEY`.

The last full run on a fresh GitHub runner passed 43 of 43 checks (22 December 2026, 08:16 UTC); the check of the local Rayls networks passed 14 of 14. The one for Canton and Paladin passed 54 of 54 on 24 December, and caught 5 of 5 changed copies; the one for their stress tests passed 39 of 39 and caught 4 of 4. `src/tamper.mjs` changes copies of the results on purpose; the checker caught all 7 changed copies.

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
| Canton and Paladin: rounds, guesses, searches, results | `data/networks-run-1`, `data/networks-run-2`, `data/networks` (run 3), scripts in `networks` |
| Canton and Paladin: every clue over all rounds | `data/networks-every-clue.json` |
| Canton and Paladin: stress tests, every record | `data/stress-networks` (the last trial before it: `data/stress-trial`), scripts in `stress-networks` |
| Plan and its additions | `PLAN.md`, `PLAN-ADDENDUM.md` to `-7.md`, `local/PLAN-LOCAL.md` |
| Every evidence file, unchanged | `data/SHA256SUMS.txt`: 708 files. The hash of the list went [on the Rayls testnet](https://testnet-explorer.rayls.com/tx/0x2e091fa4c2b13eb580af771e1cfb491f88b1863fbd64a396e7d1135de3396123) on 26 December 2026, 19:00 UTC |
| Pictures | `data/pictures`, drawn by `src/figure.mjs` |

## Scope

- Test tokens on a public testnet, and throwaway local networks. All banks are my own test accounts, run by script.
- "Settled" here means that both test tokens moved in one transaction, not legal settlement.
- Canton and Paladin ran as development networks on one machine, with the test tokens and example flows from their own repositories. On Paladin the bonds are a Noto token with a basic notary (its tutorial adds private hooks), and the cash is Zeto_Anon, one of several Zeto tokens. An app that settles in another way could show more. The stress tests were played three times each, and no node was switched off in the middle of a trade. I didn't read the records of Canton's synchronizer, which carries the encrypted messages.
- In the 99 trades on Canton and Paladin, the search of the whole node leaves out the "every amount" trades: their balances have only two decimals and could turn up by accident. A balance that is zero or equals the trade is left out too, as when Bank A sells everything: that number is the trade itself, so finding it would show nothing.
- The coin test covers one trade size and two balance ranges per bank. It shows that this script found no clue, with planted clues as a control; it is not a security proof or an audit.
- With clues planted on purpose, the script caught one extra byte of data and a 100,000 gas difference. It missed 1,000 and 10,000 gas, because gas varies more than that from trade to trade.
- In my Paladin set-up a step sometimes stopped, mostly because its receipt never came. I played 14 of the 120 rounds again from the start, with new tokens and the same coins; the logs say which.
- For Bank A, the clue the script picked in practice gave the same answer in all 20 scored rounds. So I also tried every clue over all 28 rounds, one by one and all together. Neither did better than reshuffled coins.
- Rounds 8 to 22 and 24 to 28 ran with a revised set-up script after two stops; `PLAN-ADDENDUM-2.md` says what changed and why.
- This is about what the other bank can read, not about the proof system. Enygma's proofs and [Paladin's Zeto](https://github.com/LFDT-Paladin/paladin/blob/67b3c0cf35193a4baa56995d4d843f531d35beb9/README.md) use the BN254 curve, which Ethereum Foundation researchers said on [6 December 2026](https://blog.ethereum.org/2026/12/06/bn254-security-warning) should be treated as insecure, "including against classical, non-quantum attackers". Rayls is moving Enygma off it, with an update promised for early 2027 ([editor's note, 7 December 2026](https://www.rayls.com/blog/rayls-enygma-dvp-testnet?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)). Its roadmap puts quantum-secure proofs before the mainnet launch, without dates ([23 December 2026](https://www.rayls.com/blog/rayls-post-quantum-roadmap?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)). Enygma Public runs on test tokens only; for a Private Network, ask the operator which proof system it runs today. Paladin says its Noto tokens aren't affected; I didn't check the others.
- The auditor's view on Enygma Public comes from the Rayls blog and docs. I tested the operator's view on a local Private Network only.

## Sources

Read between 21 and 26 December 2026. The full list with quotes is in [SOURCES.md](SOURCES.md).

- [DvP on the Rayls Enygma Public testnet](https://www.rayls.com/blog/rayls-enygma-dvp-testnet?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar), Rayls, 27 November 2026; [What is Rayls](https://www.rayls.com/what-is-rayls?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar), 23 December 2026; [Post-quantum roadmap](https://www.rayls.com/blog/rayls-post-quantum-roadmap?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar), 23 December 2026
- [How Enygma Public works](https://docs.rayls.com/docs/how-enygma-public-works?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar), [Who sees what in Enygma Public](https://docs.rayls.com/docs/enygma-public-who-sees-what?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar), [Private DvP with Enygma](https://docs.rayls.com/docs/enygma-private-dvp?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar), [Privacy and auditing](https://docs.rayls.com/docs/enygma-privacy-and-auditing?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar), Rayls docs
- [Use cases](https://docs.canton.network/overview/understand/use-cases) and [privacy model](https://docs.canton.network/appdev/deep-dives/privacy-model), Canton docs; [CIP-0112](https://github.com/canton-foundation/cips/blob/9024f6398a2d5255eb169aa861c791766429bf84/cip-0112/cip-0112.md), Canton token standard version 2, 12 June 2026
- [Tokenization service goes live](https://www.dtcc.com/press-releases/2026/dtcc-tokenization-service-goes-live), DTCC, 28 October 2026
- [Noto](https://lfdt-paladin.github.io/paladin/head/architecture/noto) and [Zeto](https://lfdt-paladin.github.io/paladin/head/architecture/zeto), Paladin docs; [Project Agorá](https://www.bis.org/project/agora), BIS
- [Prividium Connect](https://prividium.com/newsroom/introducing-prividium-connect), ZKsync, 10 November 2026; [Prividium access model](https://docs.prividium.com/getting-started/introduction/access-model)
- [ERC-7984, the confidential token standard](https://www.zama.org/post/erc-7984-the-confidential-token-standard-explained), Zama, 17 February 2026; [OpenZeppelin's code](https://github.com/OpenZeppelin/openzeppelin-confidential-contracts/blob/9e108ffcb611f24d706c1785cf943936f0ad775c/contracts/token/ERC7984/ERC7984.sol#L392-L413)
- [Privacy-enabled tokenization](https://www.taurushq.com/security/privacy-enabled-tokenization/), Taurus
- [DvP program](https://solana.com/developers/docs/defi/dvp-program) and [confidential settlement](https://solana.com/developers/docs/defi/confidential-settlement), Solana docs
- [What privacy really means for tokenised money](https://quant.network/perspectives/what-privacy-really-means-for-tokenised-money/), Quant, 6 November 2026
- [Privacy in wholesale cross-border payments](https://www.suerf.org/publications/suerf-policy-notes-and-briefs/privacy-in-wholesale-cross-border-payments-assessing-project-agora/), SUERF Policy Note 420, 10 September 2026

Rayls: [rayls.com](https://www.rayls.com/?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar). Try the trade yourself on the [Enygma Public testnet](https://enygma-testnet.rayls.com/?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar).

I'm part of The Rail, the Rayls community program, which rewards contributions.
