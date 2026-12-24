# Addendum 7 to the test plan: can anything make Canton or Paladin give the number away?

Written on 24 December 2026 (UTC), before the scored run. The coin test of addendum 6 always played the same good trade. Real trades go wrong, and banks hold their bonds in odd ways. On Rayls I had already tried those cases (`src/stress.mjs`). This page puts the same list, and a few more, to the two networks I ran locally.

I played each situation once or twice while writing the scripts, so I know roughly what to expect. The scored run plays every situation three times on a fresh machine, with new random balances.

## The situations

Unless it says otherwise, Bank A sells 10 bonds to Bank B for 1,000 in cash.

| Situation | Canton 1 and 2 | Paladin | What it looks for |
|---|---|---|---|
| A normal trade | yes | yes | The baseline. Before Bank B has done its part the settlement is tried (it must fail), and after it the same trade is settled a second time (it must fail) |
| Straight payment | yes | yes | No trade at all: each bank pays the other directly from a larger holding |
| Sells everything | yes | yes | Bank A has nothing left. Does the other bank's node get a different set of records? |
| Holds its bonds in five pieces | yes | yes | The same question for a bank whose bonds are split |
| Sells 1 bond, sells 4,000 bonds | yes | yes | Does the size of the trade change the set of records? |
| Buys instead of sells | yes | yes | Bank A pays cash and gets bonds |
| Takes the bonds back | yes | yes | Bank A changes its mind after it set the bonds aside. A settlement after that must fail |
| The deadline passes | yes | no | Both banks have done their part, nobody settles in time. A late settlement must fail. Paladin's swap contract has no deadline, so there is nothing to test |
| Bank B is short of cash | yes | yes | Bank B holds 300 to 500 and owes 1,000. What do Bank A and the venue get to see of that? |
| The price changes | yes | yes | Bank B sets aside 900 for a price of 1,000 (Canton), or Bank A takes the bonds back and sells for 900 (both). The old terms must fail |
| Every amount | no | yes | Paladin keeps a hash of each bond and cash entry on its public chain. Bank B tries all 600,001 amounts from 0.00 to 6,000.00 against those hashes, with every secret number its own node was given and with none, to find the bonds Bank A kept. Bank A does the same for the cash Bank B kept. Canton has no public chain to try |

## What I count

1. The balances of both banks afterwards are what they should be.
2. Everything that must fail does fail.
3. In the records each node was given during the situation: is the other bank's balance from before or after anywhere in them?
4. The same in the whole of each bank's node at the end. For Canton that is every transaction it was given, for Paladin a dump of its database.
5. Does Bank B's node get the same kinds of records as in a normal trade? This is about the kinds and their number, not about their content. For Paladin I also count the bytes on its public chain.

Balances have six decimals, so one of them can't turn up in the data by accident. "Every amount" needs whole cents, so I leave those balances out of the search in point 4. A balance that equals the trade itself, or is zero, can't show who saw it and is left out too.

Controls: each bank's own balances must be found on its own node. The search over every amount must find the kept amount when it's given the holder's own secret number, and must find the amount the reader was paid.

## How I read the result

If the other bank's balance turns up on a node that shouldn't have it, I say so, with the situation. If something that must fail goes through, I say that too. I report the counts whatever they are.

A step on Paladin sometimes never gets its receipt. Then I play that situation again from the start with new tokens, and the log says so. Only the complete one counts.

## What it won't show

Three times each is enough to see what the software does, not how often something rare happens. It's the example trade flow of each network on one machine, with both banks run by me. Taking the bonds back on Paladin is tried before the sale is handed to its swap contract. I don't switch nodes off in the middle of a trade, and I don't attack the software.
