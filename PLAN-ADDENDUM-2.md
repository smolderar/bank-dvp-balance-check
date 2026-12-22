# Second addendum to the plan

Written on 22 December 2026, before any guess was made and before any coin was opened. Rounds 1 to 7 and 23 were finished.

The runner stopped twice for reasons that have nothing to do with the question:

1. The faucet refused one account and the script treated that as a failure.
2. In round 24 Bank A's small balance had ended up in pieces of less than 10 tBOND. A DvP spends one shielded note, so the app could not make the offer.

`src/rounds2.mjs` fixes both. A faucet refusal is now just a wait. And after a balance is set, Bank A pays the full amount to itself once, which joins the pieces into one note. It does that in every round, small or large, so the steps look the same for both. Bank B does it only if no single note covers the price.

All of this happens before the offer. The trade, the clues and the guessing rule are untouched: `src/round.mjs` and `src/guess.mjs` are still the anchored files. No finished round is repeated or dropped.
