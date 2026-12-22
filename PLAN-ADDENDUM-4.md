# Addendum 4 to the test plan

Written on 22 December 2026 (UTC), after the reveal. It concerns only the trades that don't go to plan (`src/stress.mjs`).

The first try is kept in `data/stress.json` as `editFirstTry`. In it, Bank B's second acceptance was refused because its cash sat in small pieces: a swap spends one shielded note. That refusal says nothing about accepting an offer twice, so I run that test again with enough cash in one note, and Bank B now tries the old terms before it accepts the new ones. The trade with another size stopped for the same reason on Bank A's side and runs again too.
