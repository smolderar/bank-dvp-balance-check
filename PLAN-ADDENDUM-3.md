# Addendum 3 to the test plan

Written on 22 December 2026 (UTC), while rounds 8 to 28 were still running and before any coin was opened. The anchored files stay as they are.

1. **All clues at once** (`src/together.mjs`). `src/guess.mjs` uses one clue and `src/everyclue.mjs` tries every clue one at a time. This script puts all of them side by side: it hides one round, learns from the other 27 what a small and a large round look like on average, and guesses the hidden one. The score is compared with 1,000 reshuffles of the same coins. The public trades go through the same script and should score close to 28 of 28.

2. **Trying every amount** (`src/match.mjs`). The plan promised a brute-force try on one round; this is how it works. A hidden balance sits on the chain as Poseidon(owner's public spend key, salt, amount, token id). Bank B can look up the key and the token and can list every amount from 0.00 to 6,000.00. The script tries them all with every salt Bank B was given in round 28. Two controls go with it: the same search must find the cash Bank B paid itself, and it must find Bank A's balance when it is given the salt only Bank A holds.

3. **Public side of the private trades.** The same script re-reads every private trade transaction and counts ordinary token transfers of tBOND and tCASH. The plan said "read the public token balances afterwards", but the same accounts also run the public trades, so their public balances say nothing about the private ones. Counting transfers inside the private transactions answers the question I meant.

4. `src/stress.mjs` now waits for the faucet when test RLS runs low (`src/fuel.mjs`). The tests in it are unchanged.
