# Plan for the local Private Network test

Written on 22 December 2026, before the three counted runs. One trial run came first, to learn the steps.

The testnet rounds use Enygma Public, a testnet pilot. Banks in a closed group would use a Rayls Private Network with Enygma Sovereign, so I test that too. No public testnet is needed for it: the official `rayls` CLI starts the whole network on one machine.

## Setup

A fresh GitHub runner starts four banks (A, B, C, D), each with its own chain, and the Private Network Hub they share: `rayls init --full --members 4 --public-chain local`. Bank A issues a test bond (ERC-1155). Bank B issues test cash (an Enygma token). Both are approved with the official Hardhat tasks from `rayls-sovereign-contracts`.

Each bank moves part of its holding into DvP, then Bank A sells bonds to Bank B for cash in one private DvP.

## The question

The Hub is the only thing all four banks share. Every member can read every block of it. After the trade, can a member find the amounts there?

The amounts are odd on purpose, so they can be searched for. In every run the deposits and the trade are the same, only what the banks hold is different.

| | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| Bank A issues (bonds) | 904,847,003,019 | 88,120,554,771 | 7,300,451,929,313 |
| Bank B issues (cash) | 512,377 | 7,903,111 | 19,447 |
| Bank A deposits | 71,911,027,443 | same | same |
| Bank B deposits | 7,331 | same | same |
| The trade | 10,357,019,211 bonds for 1,223 cash | same | same |

`hub.cjs` reads every transaction and every event on the Hub, from the first block to the last, and searches them for each of these numbers and for what is left on deposit after the trade.

## What the Rayls docs say to expect

- Issuing is visible: "the amount and the participant of every mint and burn" (Who sees what: privacy and oversight).
- Asset deposits are visible: "observers see which token entered and later left DvP" (Private DvP with Enygma, about ERC-721).
- "Enygma amounts are hidden", and the terms are encrypted for the counterparty.
- The Private Network operator, the network's supervisor, can read every transfer and the swap terms.

So I expect to find what each bank issued and what Bank A put on deposit, and not to find Bank B's deposit, the cash paid or the cash left.

## Control

The numbers that must be visible by design (both issues) have to be found. If they aren't, the search is broken and the run doesn't count.
