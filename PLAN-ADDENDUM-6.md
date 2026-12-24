# Addendum 6 to the test plan: the same question on other networks

Written on 24 December 2026 (UTC), before the scored rounds on these networks. I had already played trial rounds with other hidden coins to get the scripts working, and I say below what I saw in them.

So far I ran only Rayls myself and read the code and the documentation of the others. Reading isn't testing. So I put the same question to two more networks that banks look at: after a trade, does the other bank's node hold what my bank has left?

## What runs

| Network | What I start | The trade |
|---|---|---|
| Canton, token standard version 1 | A local network from Canton's open-source release 3.8.1: one node each for Bank A, Bank B, an uninvolved Bank C, the trading venue and the token issuers | The official test tokens and the official OTC trading app from the Splice repository, tag 0.11.0 |
| Canton, token standard version 2 | The same five nodes | The official version 2 test tokens and trading app |
| Paladin | Its own three-node development network, release 1.0.1-rc.2: node 1 issues both tokens and is the notary, node 2 is Bank A, node 3 is Bank B | Paladin's atomic swap: the bonds are a Noto token (a notary approves each move), the cash is a Zeto token (zero-knowledge proofs) |

ZKsync Prividium is missing because its images need a login from Matter Labs.

Every trade is 10 bonds for 1,000 in cash. Before each one a hidden coin gives each bank a small balance or one about 100 times larger, in the same ranges as on Rayls: 40 to 60 or 4,000 to 6,000 bonds, 4,000 to 6,000 or 400,000 to 600,000 in cash. Balances now have six decimals, so one of them can't turn up in the data by accident.

40 rounds per network: 20 for practice, 20 that count. On Rayls the script practised on 8. More practice makes the reader stronger, not weaker.

## Who reads

Every node plays the reader, one after the other, with everything the network gave it in that trade: each record it can open, plus their number, size and timing. On Paladin each reader also gets the public transactions, and one more reader ("outside") gets only those. The script doesn't know what any field means. It turns every number into a clue, finds the single clue and cut-off that sorts the practice rounds best, and uses only that on the 20 scored rounds.

After the guesses are saved, two searches use the real numbers:

1. In each trade: is a balance from before the trade, or what was left after it, anywhere in the records a node was given?
2. At the end: is any of them anywhere in the whole node? For Canton that is every transaction the node was given since round 1. For Paladin it's a dump of the node's whole database.

## How I read the result

- 18 or more right out of 20: that reader can tell the balance. By luck this happens about 2 times in 10,000.
- 6 to 14: what a coin toss gives in 95% of cases. With this many readers, one of them landing just outside by luck is likely.
- 15 to 17: I play 20 more rounds for that network and report both.
- A node that is given nothing in a trade gets no score. There is nothing to guess from.
- Controls: each bank's own node must reach 18 or more about its own balance, and both searches must find what a bank has left on its own node in all 40 rounds. Amounts that were never used (decoys) must not be found. If a control fails, the round set doesn't count.

A step on Paladin sometimes never gets its receipt (one did in the trial rounds). Then I play that round again from the start with new tokens and the same coins, and the log says so.

What I expect after the trial rounds: the other bank's node doesn't hold the balance on any of the three. The issuer's node does on Canton, and for the Noto bonds on Paladin. I report the counts whatever they are.

## What it won't show

These are development networks on one machine with test tokens, not a bank's production setup. I play the official trade flow of each network once per round, not every app that can be built on it: an app that pays straight from a larger holding could show more. On Canton I read what each node gets, not the records of the synchronizer that carries the encrypted messages. And who may read a balance by agreement (an auditor, a node operator) is a matter of setup that this test doesn't measure.

The hidden coins come from a random number that the machine draws at the start. Before round 1 one hash goes on the Rayls testnet. It covers this page, the scripts and the hash of that random number.
