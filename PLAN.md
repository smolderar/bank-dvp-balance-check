# Test plan

Question: How can two banks settle tokenized assets on-chain without revealing their balances to each other?

Written on 21 December 2026 (UTC), before the first counted round. A hash of this file, of the scripts it names and of the hidden seed goes on the Rayls testnet before round 1 (`data/anchor.json`).

## What I want to know

After two banks trade, can one bank tell how much the other still holds? I test it on the Rayls Public Chain testnet, twice:

- **Private trades** use the DvP (delivery versus payment) feature of Enygma Public, a testnet pilot. The scripts drive the app's own client at enygma-testnet.rayls.com.
- **Public trades** use a small atomic DvP contract (`contracts/PublicDvp.sol`) and ordinary token balances. This is the baseline.

All money is test money: 10 tBOND (a made-up bond) against 1,000 tCASH (made-up cash). Bank A, Bank B, an uninvolved Bank C and a treasury account are four throwaway test accounts of mine.

## The coin flips

Before every trade a hidden coin decides whether Bank A holds a small balance (40 to 60 tBOND) or a large one (4,000 to 6,000), and a second coin does the same for Bank B's cash (4,000 to 6,000 or 400,000 to 600,000). The public trades get coins of their own.

Every coin and every exact balance comes from one 32-byte seed (`src/coins.mjs`). The seed's hash is published now, the seed itself only after the guesses are committed. Anyone can then recompute every coin.

The balance is set by one private transfer per bank per round, before the offer. Those transfers are not part of the trade.

## The guesses

`src/guess.mjs` plays the other bank. It gets everything that bank can see about a trade:

- what the bank's own key opens in the offer;
- the public record of every transaction in the trade: gas, call-data size, number and size of logs, sealed messages, nullifiers, commitments, token transfers, seconds between steps;
- for the public trades, also the balance anyone can read from the token contract.

Rounds 1 to 8 are practice: the script sees the answers and picks the one clue and cut-off that sorts small from large best. Rounds 9 to 28 are scored: 20 guesses per bank, using only that clue.

What the numbers mean:

- Pure chance gives 10 of 20. 6 to 14 is the 95% chance range.
- The public trades should give 20 of 20, which shows the script can use a clue when there is one.
- A planted clue is added to a copy of the private data (a slightly higher gas limit when the balance is large). The script must find it.

I report the score whatever it is. If a private score lands outside the chance range, or a key opens a message I didn't expect, I stop and check why before going on.

## The key check

An offer and its settlement carry sealed messages. In every round each message is tried with three keys: Bank A's, Bank B's and Bank C's. From reading the app's code I expect:

- Bank B opens three messages in the offer: what it gets, what it pays, and the key to pay to. It also opens its own change after accepting.
- Bank A opens its own notes: its change, what it will receive, and the note under offer.
- Bank C opens none.

After the reveal I publish the read-only view keys of the three test banks, so anyone can repeat this.

## Other ways to look

- Read the public token balances of both banks' addresses after the private trades.
- Read what the DvP contract stores for an open offer.
- Try to match the hidden commitments of one round by brute force, with every amount from 0.00 to 6,000.00 and everything Bank B was told.
- Put all rounds together: what does Bank B know after 28 trades?

## When a trade does not go to plan

One run each: Bank A takes the offer back; nobody accepts before the deadline; Bank B can't afford the price, Bank A edits the offer and Bank B accepts; Bank B tries to accept twice.

Three more trades with other sizes and with the two assets swapped, to see whether the public record changes with the size or the asset.

## What this does not test

- Enygma Public is a testnet pilot. The Rayls Foundation holds the designated auditor's key there, and the auditor can read both sides. I don't have that key, so the auditor's view comes from the Rayls docs.
- Rayls Private Networks (Enygma Sovereign) are the product for closed groups of banks. This plan doesn't test them.
- By design Bank B learns that Bank A has at least what it offers.
- Moving tokens into the shielded balance is a public step that shows the address, the token and the amount.

Two trial rounds ran before this plan, to learn the cost and check the scripts. They are not counted.
