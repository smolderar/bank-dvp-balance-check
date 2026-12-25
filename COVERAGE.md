# Which networks ran, and which didn't

One page for every test behind [the answer](README.md). Trial rounds and one trade by hand in the app, for the video, aren't counted. All dates are 2026, in UTC. "Local" means a throwaway network on a GitHub runner, started with the project's own tools.

| Network | How | What I did | How often | When |
|---|---|---|---|---|
| Rayls Enygma Public, a testnet pilot | Live testnet | 28 private trades with hidden coins, 336 sealed messages tried with three keys, every amount tried for one trade, then single trades of other sizes and trades that don't go to plan | 28 rounds over seven hours, the later trades once (the price change and the 4,000-bond trade were set up twice) | 21 and 22 December |
| Ordinary public token on the same testnet, a contract of mine | Live testnet | 28 trades with hidden coins, as the baseline | The same 28 rounds | 21 and 22 December |
| Rayls Private Network with four banks | Local | One trade per network. Every transaction and event on the Hub searched, the operator's audit service asked in one of them | 4 fresh networks | 22 December |
| Canton 3.8.1, token standard version 1 and version 2 | Local | 240 trades with hidden coins, 66 stress tests | 3 runs on fresh machines, the stress tests in one run | 24 December |
| Paladin 1.0.1-rc.2, Noto bonds against Zeto cash | Local | 120 trades with hidden coins, 33 stress tests | The same 3 runs, the stress tests in one run | 24 December |
| Two ERC-7984 tokens on Ethereum, confidential USDT and USDC | Read only | Asked the public access list who may decrypt 200 transfers. No trades of mine | At 2 blocks, half an hour apart | 23 December |
| ZKsync Prividium | Not run | The images for its local version need [a login from Matter Labs](https://github.com/matter-labs/local-prividium). I read its pages | | 21 to 25 December |
| CMTAT Confidential | Not run | Its [token code](https://github.com/CMTA/CMTAT-Confidential) is public and builds on OpenZeppelin's ERC-7984 code, which I read. On the CMTA, Taurus and Zama pages I read I found no code for its confidential DvP | | 23 and 25 December |

## Which situation was played where

| Situation | Enygma Public | Private Network | Canton 1 and 2 | Paladin |
|---|---|---|---|---|
| A normal trade | yes | yes | yes | yes |
| 1 bond, 4,000 bonds | yes | no | yes | yes |
| Bank A buys instead of selling | yes | no | yes | yes |
| Bank A sells everything it has | no | no | yes | yes |
| Bank A holds its bonds in five pieces | no | no | yes | yes |
| Bank A takes its bonds back | yes | no | yes | yes |
| The deadline passes | yes | no | yes | its swap has none |
| Bank B is short of cash | yes | no | yes | yes |
| The price changes | yes | no | yes | yes |
| Settled too early | not possible: one call settles both sides | no | yes | yes |
| Settled twice | yes | no | yes | yes |
| Straight payments, no trade | no | no | yes | yes |
| The other bank tries every amount | yes | no | no public chain | yes |

On Canton and Paladin each situation was played three times per version. The results are in `data/rounds`, `data/match.json` and `data/stress.json` (Enygma Public), `local` (Private Network) and `data/stress-networks` (Canton and Paladin). The trades with hidden coins on Canton and Paladin are in `data/networks-run-1`, `data/networks-run-2` and `data/networks`.
