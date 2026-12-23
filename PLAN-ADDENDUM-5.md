# Addendum 5 to the test plan

Written on 23 December 2026 (UTC), before the first run of `src/encrypted.mjs`.

The 28 rounds ask one thing of Rayls: whose key opens what the seller has left? I want to put the same question to another design that runs with real money, without sending anything.

Confidential USDT and confidential USDC are live tokens on Ethereum. They follow ERC-7984: every balance and every amount is an encrypted value with a handle, and an on-chain access list says which account may decrypt which handle. The list is public, so anyone can read it.

For the latest 100 transfers of each token between two different holders (fewer if there aren't that many in the last 200,000 blocks), at one fixed block, I ask the access list:

1. May the receiver decrypt the amount it got? I expect yes.
2. May the receiver decrypt what the sender has left (the sender's current balance)? I expect no.
3. Control: may the sender decrypt its own balance? This must be yes, or I'm asking the wrong question.
4. Control: may an account that has nothing to do with the transfer decrypt either one? I expect no.
5. Is the sender's balance marked as decryptable by everyone? I expect no.

Token addresses come from Zama's list of mainnet contracts, the address of the access list from version 0.13.4 of the `@fhevm/solidity` package. I report the counts whatever they are.

What it won't show: the tokens here are payment tokens, not a trade of a bond against cash. The access list says who may ask for decryption. It says nothing about the group of nodes that does the decrypting. I save transaction hashes and answers, not the holders' addresses.
