# Sources

Every page behind the README and the article, with the words I rely on and the day I read it (UTC). Some were read as stored copies, so check the live page before you quote it. "Not on the page" is what I looked for and didn't find there.

## Rayls

**[Rayls: DvP is live on the Rayls Enygma Public testnet](https://www.rayls.com/blog/rayls-enygma-dvp-testnet?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)**  
Page date: 27 Nov 2026, editor's note 7 Dec 2026. Read: 21 and 23 Dec 2026.  
The public sees "That a DvP was offered, its deadline, and that it later settled, was edited or was taken back. Not who, which tokens or how much." The counterparty sees "The offer's terms, and who made it." The auditor sees "Everything: both parties, both tokens and both amounts, for every offer, past ones included." "On this pilot, the Rayls Foundation holds the auditor key." "The chain stores each balance as a hash of its owner's spend key, a salt, the amount and the token." "When @bob accepts, a single onchain call spends both sides and creates the new balances for each of them." An offer "stays open for a day by default"; after the deadline "anyone can return the note, but only to her." "Every note and every set of terms is encrypted with AES-256-GCM, under a key agreed through ML-KEM-768". Editor's note: "Rayls is moving Enygma's proofs off BN254 and will share an update in early 2027."  
Not on the page: whether the counterparty can see the rest of your balance.

**[Rayls: How Enygma Public works](https://docs.rayls.com/docs/how-enygma-public-works?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)**  
Page date: modified 11 Nov 2026. Read: 23 Dec 2026.  
A payment "builds the recipient's note and a change note for the sender, each encrypted to its owner's view key." "Only the owner and the auditor can open it." "The proof shows that the notes are the sender's, that they are in the vault, that they are unspent, and that the amounts add up with nothing created." "The testnet's proving and verifying keys come from a single-party setup, which is suitable for testing only."  
Not on the page: DvP.

**[Rayls: Who sees what in Enygma Public](https://docs.rayls.com/docs/enygma-public-who-sees-what?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)**  
Page date: modified 11 Nov 2026. Read: 21 Dec 2026.  
Anyone can see "For a shield or an unshield: the address, the token and the amount." The auditor sees "Every shielded transaction, decrypted" and can't "spend or move anyone's funds."  
Not on the page: DvP.

**[Rayls: Private DvP with Enygma (Private Networks)](https://docs.rayls.com/docs/enygma-private-dvp?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)**  
Page date: modified 25 Nov 2026. Read: 21 Dec 2026.  
"NFT deposits and withdrawals are visible." "Enygma amounts are hidden." The terms are encrypted for the counterparty; since the operator "holds every participant's view key, it can read swap terms too." "Swap events are public." A pending swap is valid for "two days by default"; either side can cancel it.  
Not on the page: ERC-1155 deposits (the visible-deposit line is about NFTs).

**[Rayls: Enygma: privacy and auditing (Private Networks)](https://docs.rayls.com/docs/enygma-privacy-and-auditing?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)**  
Page date: modified 25 Nov 2026. Read: 21 Dec 2026.  
Hub members see "the amount and the participant of every mint and burn". A participant can't see "The other participants' messages and balances." "plan for at least four participants". The operator "sees only what crosses the Hub", can read but can't spend, and can freeze a token for a participant.

**[Rayls: DvP on Rayls Private Networks](https://docs.rayls.com/docs/delivery-vs-payment-on-rayls-private-networks?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)**  
Page date: modified 22 Oct 2026. Read: 21 Dec 2026.  
Which asset pairs a Private Network can swap: an Enygma token against ERC-721 or ERC-1155.

**[Rayls: What is Rayls](https://www.rayls.com/what-is-rayls?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)**  
Page date: updated 23 Dec 2026. Read: 23 Dec 2026.  
"Enygma Sovereign, in production, settles privately between banks' Sovereign chains in a Private Network." The audit key of a network "belongs to the network operator, usually the central bank." "Núclea, Brazil's largest payment financial market infrastructure, has been in production on Rayls since June 2024, tokenising around 40,000 corporate receivables a month."  
A Private Network settles "(DvP today, with PvP and FX as custom development)".  
Not on the page: which institution settles bank-to-bank DvP.

**[Rayls: The Rayls PQAI roadmap](https://www.rayls.com/blog/rayls-post-quantum-roadmap?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)**  
Page date: 23 Dec 2026. Read: 24 Dec 2026.  
"Shielded payments move from Groth16 proofs on BN254 to hash-based post-quantum proofs." "Rayls Enygma will move to quantum-secure proofs before its mainnet launch". "The order of steps is set, but we aren't committing to dates."  
Not on the page: anything new about who can read a trade.

**[Rayls: High-level architecture](https://docs.rayls.com/docs/rayls-high-level-architecture?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)**  
Page date: modified 11 Nov 2026. Read: 23 Dec 2026.  
Lists XP Inc., Núclea and AmFi as "In production".  
Not on the page: which Rayls product each one uses.

**[Rayls: Try Enygma Public on testnet](https://docs.rayls.com/docs/try-enygma-public-on-testnet?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)**  
Read: 23 Dec 2026.  
Live on testnet, with test tokens that have no value.

**[Rayls: The auditor's view, a demo with sample data](https://enygma-testnet.rayls.com/auditor-demo/explorer?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)**  
Read: 23 Dec 2026.  
"Sample data, no wallet. An auditor sees this for every shielded transaction, past ones included: who paid whom, and how much. It can't move or freeze funds." Next to each of the five sample payments it shows the payer's change.  
Not on the page: a DvP.

## Canton

**[Canton: Use cases](https://docs.canton.network/overview/understand/use-cases)**  
Page date: no date shown. Read: 21 and 22 Dec 2026.  
DvP table: buyer and seller each see "Both legs", a third party "Nothing". "The regulator observes all holdings (for compliance) without that data being public." Loan example: banks don't see "Other banks' positions".  
Not on the page: what each side sees of the other's holdings after a DvP.

**[Canton: Privacy model](https://docs.canton.network/appdev/deep-dives/privacy-model)**  
Page date: no date shown. Read: 21 and 23 Dec 2026.  
The synchronizer "cannot read transaction content, contract data, party relationships within views, or amounts and terms." "Your validator is the one entity that sees all your party's data."

**[CIP-0112: Canton Network Token Standard V2](https://github.com/canton-foundation/cips/blob/9024f6398a2d5255eb169aa861c791766429bf84/cip-0112/cip-0112.md)**  
Created 31 Mar 2026, approved 12 Jun 2026. Read: 23 Dec 2026, at commit 9024f63 of canton-foundation/cips.  
About version 1 (CIP-0056): "to show a receiver of a transfer the `TransactionFactory_Transfer` event, one would also have to show them the input holding pre-split." About its execution step: "all three parties see all consequences of the settlement." About version 2: assets get "more fine grained control over who sees what"; "at a minimum the `executors` see all legs of the entire settlement". Asset registries "have visibility across the assets managed by them."

**[DTCC: Tokenization service goes live](https://www.dtcc.com/press-releases/2026/dtcc-tokenization-service-goes-live)**  
Page date: 28 Oct 2026. Read: 23 Dec 2026.  
"currently integrated with the Canton Network and DTCC's private Besu network"; "20 DTC Participants (clients) have signed agreements to access DTS".

**[Canton 3.8.1](https://github.com/digital-asset/canton/releases/tag/v3.8.1)** and the **[test tokens and example trading apps](https://github.com/canton-network/splice/tree/c73201833f52b48d72a4e5daa8250818755f6dea/token-standard/examples)** from its repository  
Release of 10 Dec 2026; Splice tag 0.11.0, commit c732018. Run: 24 Dec 2026, by `networks/canton`.  
What the seller's node, the issuer's node and the venue's node got in one trade, and what the buyer's node didn't: `data/networks/canton-v1/R01.json.gz` and the other rounds.  
Stress tests on both networks, 24 Dec 2026: `data/stress-networks`, played by `stress-networks`.

## Paladin and Project Agorá

**[Paladin: Noto](https://lfdt-paladin.github.io/paladin/head/architecture/noto)**, **[Zeto](https://lfdt-paladin.github.io/paladin/head/architecture/zeto)** and the **[atomic swap tutorial](https://lfdt-paladin.github.io/paladin/head/tutorials/atomic-swap)**  
Page date: no date shown. Read: 21 Dec 2026.  
Noto: "The notary checks that these states would be a valid expression of the requested operation". Zeto: "an account's balance is not known by querying the smart contract". Tutorial: "Either both transfers complete successfully, or neither does."  
Not on the pages: what the counterparty sees of a balance. So I read the code:

**[Paladin code: Noto transfer](https://github.com/LFDT-Paladin/paladin/blob/67b3c0cf35193a4baa56995d4d843f531d35beb9/domains/noto/internal/noto/handler_transfer_common.go#L69-L87)** and **[Zeto notes](https://github.com/LFDT-Paladin/paladin/blob/67b3c0cf35193a4baa56995d4d843f531d35beb9/domains/zeto/internal/zeto/fungible/states.go#L62)**  
Commit 67b3c0c of LFDT-Paladin/paladin, 15 Dec 2026. Read: 23 Dec 2026.  
Noto sends the paid note to `identityList{notaryID, senderID, fromID, toID}` and the remainder to `identityList{notaryID, senderID, fromID}`, without the receiver. Zeto sends each new note to `[]string{owner}`.

**[Paladin 1.0.1-rc.2](https://github.com/LFDT-Paladin/paladin/releases/tag/v1.0.1-rc.2)**  
Release of 16 Dec 2026. Run: 24 Dec 2026, by `networks/paladin`, with the three-node development network and the atomic swap of its tutorial, with a basic notary instead of private hooks.  
How an entry becomes the hash on the public chain: `HashStruct` in `core/go/internal/statemgr/abi_schema.go` for Noto, `ZetoCoin.Hash` in `domains/zeto/pkg/types/states.go` for Zeto. `stress-networks/every-amount.mjs` rebuilds both; the hashes of what each bank kept were on the chain in all three trades.  
The swap contract of the tutorial (`solidity/contracts/shared/Atom.sol`) has no deadline.

**[SUERF: Privacy in wholesale cross-border payments: Assessing Project Agorá (Policy Note 420)](https://www.suerf.org/publications/suerf-policy-notes-and-briefs/privacy-in-wholesale-cross-border-payments-assessing-project-agora/)**  
Page date: 10 Sep 2026. Read: 21 and 23 Dec 2026.  
Payment flows can reveal information "about an institution's own business, underlying clients, or liquidity positions." "These risks are amplified on DLT platforms shared by competing institutions." Agorá uses Paladin; "the prototype uses only Pente and Noto"; "The notary sees the full transaction." The July 2026 real-value test was "not designed to test the privacy properties discussed here."  
Not on the page: counterparty view of a balance.

**[BIS: Project Agorá](https://www.bis.org/project/agora)**  
Read: 23 Dec 2026.  
"Project Agorá conducted RVT in July 2026", with transactions "totalling approximately CHF 800,000."

## ZKsync Prividium

**[Prividium Connect](https://prividium.com/newsroom/introducing-prividium-connect)**  
Page date: 10 Nov 2026. Read: 23 Dec 2026.  
"Counterparties receive the information required for their transaction, while other balances, positions and client records remain private."

**[Prividium access model](https://docs.prividium.com/getting-started/introduction/access-model)**  
Page date: no date shown. Read: 21 and 22 Dec 2026.  
"Prividium denies access by default for ordinary users." "Filtered RPC methods return only data associated with the caller's wallets unless the caller has an elevated read permission in the relevant scope."

**[Prividium's local version](https://github.com/matter-labs/local-prividium)**  
Page date: no date shown. Read: 24 Dec 2026.  
"Request access to our private docker registry before continuing with these instructions." So I couldn't run it.

**[Ledger Insights: Prividium Connect launches](https://www.ledgerinsights.com/prividium-connect-launches-to-link-private-institutional-blockchains-without-a-bridge/)**  
Page date: 10 Nov 2026. Read: 23 Dec 2026.  
"The US Cari Network, which supports more than 30 banks, has adopted the technology for its tokenized deposit network due to launch next year."

## Encrypted balances

**[Zama: ERC-7984, the confidential token standard explained](https://www.zama.org/post/erc-7984-the-confidential-token-standard-explained)**  
Page date: 17 Feb 2026. Read: 21 and 23 Dec 2026.  
"your balance, transfer amounts, and transaction details remain private by default." "Observers: You can designate addresses (like auditors or regulators) who can decrypt your balance and transfer amounts"

**[OpenZeppelin code: ERC-7984](https://github.com/OpenZeppelin/openzeppelin-confidential-contracts/blob/9e108ffcb611f24d706c1785cf943936f0ad775c/contracts/token/ERC7984/ERC7984.sol#L392-L413)** and **[observers](https://github.com/OpenZeppelin/openzeppelin-confidential-contracts/blob/9e108ffcb611f24d706c1785cf943936f0ad775c/contracts/token/ERC7984/extensions/ERC7984ObserverAccess.sol)**  
Commit 9e108ff of openzeppelin-confidential-contracts, 22 Dec 2026. Read: 23 Dec 2026.  
After a transfer the sender's new balance is allowed for the sender (`FHE.allow(ptr, from)`), the amount for both sides (`FHE.allow(transferred, from)`, `FHE.allow(transferred, to)`). An account can add an observer with access to "its transfer and balance amounts".

**[Zama: mainnet addresses](https://docs.zama.org/protocol/addresses/mainnet/apps)**  
Read: 23 Dec 2026.  
Confidential USDT and confidential USDC on Ethereum. The address of the access list is in `config/ZamaConfig.sol` of the npm package `@fhevm/solidity` 0.13.4.

**[Zama: CMTAT Confidential](https://www.zama.org/post/cmtat-confidential-launches-on-the-zama-protocol)**  
Page date: 29 Jul 2026. Read: 23 Dec 2026.  
Seturion's confidential DvP proof of concept, "using CMTAT on EVM test blockchains".

**[Taurus: Privacy-enabled tokenization](https://www.taurushq.com/security/privacy-enabled-tokenization/)**  
Page date: no date shown. Read: 23 Dec 2026.  
"Balances, transfer amounts and total supply. Addresses stay public." Readers: "Holders, and observers registered by the issuer, such as auditors and regulators." A confidential DvP "validated by BX Digital (Boerse Stuttgart Group)" on EVM test networks.

## Settlement rules and overviews

**[Quant: What privacy really means for tokenised money](https://quant.network/perspectives/what-privacy-really-means-for-tokenised-money/)**  
Page date: 6 Nov 2026, modified 11 Nov. Read: 22 and 23 Dec 2026.  
Table by where trust sits: operator (ZKsync Prividium), counterparties (Canton), issuer or notary (Paladin Noto), key committee (Zama), mathematics (Aztec, Zeto, Zcash, Rayls Enygma: "Only the parties"). For Canton: "Nobody; each party sees its own share". For Zama: "Nobody, unless enough trustees collude; addresses stay public". Prividium's "operator can still read every balance"  
Not on the page: counterparty view of a balance; the auditor.

**[BIS: Delivery versus payment in securities settlement systems](https://www.bis.org/publications/delivery-versus-payment-securities-settlement-systems.pdf)**, 1992  
Read: 23 Dec 2026.  
Principal risk, when "no mechanism exists to ensure that delivery occurs if and only if payment occurs."

**[BIS: Principles for financial market infrastructures](https://www.bis.org/cpmi/publ/d101a.pdf)**, Principle 12, 16 Apr 2012  
Read: 23 Dec 2026.  
A system "should eliminate principal risk by conditioning the final settlement of one obligation" upon the final settlement of the other.

**[Solana: DvP program](https://solana.com/developers/docs/defi/dvp-program)** and **[Confidential settlement](https://solana.com/developers/docs/defi/confidential-settlement)**  
Page date: no date shown. Read: 23 Dec 2026.  
"a settlement authority settles both legs in one transaction, so either both move or neither does." "A trade settled onchain is public by default." The second page then lists ways to keep parts of a trade confidential; "none of the three settles through the DvP program with hidden amounts."

**[EthSystems: Private PvP with ERC-7573](https://ethsystems.org/patterns/pattern-private-pvp-stablecoins-erc7573/)**  
Read: 23 Dec 2026.  
"ERC-7573 itself hides no amounts, identities, or timing."

**[Ethereum Foundation: a security warning about the BN254 curve](https://blog.ethereum.org/2026/12/06/bn254-security-warning)**  
Justin Drake and Antonio Sanso, 6 Dec 2026. Read: 26 Dec 2026.  
"BN254 should now be treated as insecure, including against classical, non-quantum attackers."

**[Paladin: README with a note on BN254](https://github.com/LFDT-Paladin/paladin/blob/67b3c0cf35193a4baa56995d4d843f531d35beb9/README.md)**  
Commit 67b3c0c, 15 Dec 2026. Read: 26 Dec 2026.  
Lists its Zeto tokens as "potentially affected" and its Noto tokens as "not affected".

**[NIST: FIPS 203](https://csrc.nist.gov/pubs/fips/203/final)**, ML-KEM, 13 Aug 2024. Read: 23 Dec 2026.

**[Bundesbank, MAS: Project Simbolon report](https://www.mas.gov.sg/-/media/mas-media-library/development/fintech/project-simbolon/project-simbolon-report.pdf)**  
Tests 10 Aug to 30 Oct 2026. Read: 21 Dec 2026.  
Proof of concept for payment against payment between two test ledgers, with simulated central bank money, DBS and Deutsche Bank.  
Not on the page: what the counterparty sees of a balance.

**[Chainlink: Privacy-preserving settlement](https://chain.link/article/privacy-preserving-settlement)**  
Page date: 3 Mar 2026. Read: 21 Dec 2026.  
A party "could prove it has sufficient funds to settle a trade without revealing its total balance."  
Not on the page: a test or a live example.

## On-chain

- Hash of the plan, the scripts and the hidden coins: [0xc6d2…8742](https://testnet-explorer.rayls.com/tx/0xc6d2e7fb12261bb72e8789d252adf413d983da587e0292ee9d453a5e27f38742), block 29,649,570, 21 December 2026, 22:54:24 UTC
- The DvP contract the Enygma testnet app uses: [0x6980…dd40](https://testnet-explorer.rayls.com/address/0x6980b68Ba0e43636dEcA7335360A8c2915acdd40)
- Test tokens: [tBOND](https://testnet-explorer.rayls.com/address/0xF8f72017BF56a06ab441f0f916f97D85848f77C5), [tCASH](https://testnet-explorer.rayls.com/address/0x1f3FD81de01D0BF13e4fE712E6D5d34347cb5aD7)
- The public baseline: [PublicDvp](https://testnet-explorer.rayls.com/address/0xBDA3dB4be850B2F74831715dd360e869b00d4441), source in `contracts/PublicDvp.sol`
- Every trade: transaction hashes in `data/rounds/`
- The access list of Zama's encrypted tokens on Ethereum: [0xcA2E…ffb6](https://etherscan.io/address/0xcA2E8f1F656CD25C01F05d0b243Ab1ecd4a8ffb6)

## Code

- Local Private Network: [rayls-sovereign-cli](https://github.com/raylsnetwork/rayls-sovereign-cli) at commit c356f9211b168c643d8f25d26df709af7dc4dd92, image digests in `local/versions.txt`
- The commitment formula: [Enygma](https://github.com/raylsnetwork/Enygma), `enygma_dvp/src/core/utils.go`, `Erc20CommitmentV2`
