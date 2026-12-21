# Addendum to the plan

Written on 21 December 2026 while the rounds were running, before any guess was made and before any coin was opened.

The plan says a planted clue ("a slightly higher gas limit when the balance is large") must be found by the guessing script. While writing the checker I saw that the gas limit of the settlement already moves by tens of thousands from one trade to the next, so a planted 1,000 gas would drown in that. One size is not a fair control.

So I plant four sizes instead, each in its own copy of the private data: one extra byte of call data, 1,000 gas, 10,000 gas and 100,000 gas. I report which ones the script finds. That shows how small a leak this test can see.

The guessing script also has a weak spot: with only 8 practice rounds, a clue that is just luck can look perfect and win over a real one. So I add a second look, after the coins are opened. `src/everyclue.mjs` takes every clue on its own over all 28 private rounds, finds the best one, and compares it with 10,000 reshuffles of the same coins. If luck does as well more than 5% of the time, there is no sign of a leak. The planted clues go through the same test.

The 20 scored guesses per bank stay the main result. Nothing else in the plan changes.
