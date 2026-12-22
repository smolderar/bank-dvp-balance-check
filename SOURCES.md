# Sources

Every page behind the README, with the words I rely on and the day I read it (UTC). Some were read as stored copies, so check the live page before you quote it. "Not on the page" is what I looked for and didn't find there.

**[Rayls: DvP is live on the Rayls Enygma Public testnet](https://www.rayls.com/blog/rayls-enygma-dvp-testnet?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)**  
Page date: 27 Nov 2026, editor's note 7 Dec 2026. Read: 21 Dec 2026.  
The public sees "That a DvP was offered, its deadline, and that it later settled, was edited or was taken back. Not who, which tokens or how much." The counterparty sees "The offer's terms, and who made it." The auditor sees "Everything: both parties, both tokens and both amounts, for every offer, past ones included." "On this pilot, the Rayls Foundation holds the auditor key." "The chain stores each balance as a hash of its owner's spend key, a salt, the amount and the token." "When @bob accepts, a single onchain call spends both sides and creates the new balances for each of them." An offer "stays open for a day by default"; after the deadline "anyone can return the note, but only to her."  
Not on the page: whether the counterparty can see the rest of your balance.

**[Rayls: Who sees what in Enygma Public](https://docs.rayls.com/docs/enygma-public-who-sees-what?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)**  
Page date: modified 11 Nov 2026. Read: 21 Dec 2026.  
Anyone can see "For a shield or an unshield: the address, the token and the amount." The auditor sees "Every shielded transaction, decrypted" and can't "spend or move anyone's funds."  
Not on the page: DvP.

**[Rayls: Private DvP with Enygma (Private Networks)](https://docs.rayls.com/docs/enygma-private-dvp?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)**  
Page date: modified 25 Nov 2026. Read: 21 Dec 2026.  
"NFT deposits and withdrawals are visible." "Enygma amounts are hidden." The terms are encrypted for the counterparty; since the operator "holds every participant's view key, it can read swap terms too." "Swap events are public."  
Not on the page: ERC-1155 deposits (the visible-deposit line is about NFTs).

**[Rayls: Enygma: privacy and auditing (Private Networks)](https://docs.rayls.com/docs/enygma-privacy-and-auditing?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)**  
Page date: modified 25 Nov 2026. Read: 21 Dec 2026.  
Hub members see "the amount and the participant of every mint and burn". A participant can't see "The other participants' messages and balances." "plan for at least four participants". The operator "sees only what crosses the Hub", can read but can't spend, and can freeze a token for a participant.

**[Rayls: DvP on Rayls Private Networks](https://docs.rayls.com/docs/delivery-vs-payment-on-rayls-private-networks?utm_source=github&utm_medium=community&utm_campaign=the_rail&utm_content=smolderar)**  
Page date: modified 22 Oct 2026. Read: 21 Dec 2026.  
Which asset pairs a Private Network can swap: an Enygma token against ERC-721 or ERC-1155.

**[Canton: Use cases](https://docs.canton.network/overview/understand/use-cases)**  
Page date: no date shown. Read: 21 and 22 Dec 2026.  
DvP table: buyer and seller each see "Both legs", a third party "Nothing". "The regulator observes all holdings (for compliance) without that data being public." Loan example: banks don't see "Other banks' positions".  
Not on the page: what each side sees of the other's holdings after a DvP.

**[Canton: Privacy model](https://docs.canton.network/appdev/deep-dives/privacy-model)**  
Page date: no date shown. Read: 21 Dec 2026.  
The synchronizer "cannot read transaction content, contract data, party relationships within views, or amounts and terms." "Your validator is the one entity that sees all your party's data."

**[Paladin: Noto](https://lf-decentralized-trust-labs.github.io/paladin/head/architecture/noto)**  
Page date: no date shown. Read: 21 Dec 2026.  
"The notary checks that these states would be a valid expression of the requested operation"; a state "encodes an owning address, an amount, and a randomly-chosen salt"  
Not on the page: what the counterparty sees of a balance.

**[Paladin: Zeto](https://lf-decentralized-trust-labs.github.io/paladin/head/architecture/zeto)**  
Page date: no date shown. Read: 21 Dec 2026.  
"an account's balance is not known by querying the smart contract"  
Not on the page: what the counterparty sees of a balance.

**[Paladin: Atomic swap tutorial](https://lf-decentralized-trust-labs.github.io/paladin/head/tutorials/atomic-swap)**  
Page date: no date shown. Read: 21 Dec 2026.  
"Either both transfers complete successfully, or neither does."  
Not on the page: what the counterparty sees of a balance.

**[ZKsync: Prividium access model](https://docs.prividium.com/getting-started/introduction/access-model)**  
Page date: no date shown. Read: 21 and 22 Dec 2026.  
"Prividium denies access by default for ordinary users." "Filtered RPC methods return only data associated with the caller's wallets unless the caller has an elevated read permission in the relevant scope."

**[Zama: ERC-7984, the confidential token standard explained](https://www.zama.org/post/erc-7984-the-confidential-token-standard-explained)**  
Page date: 17 Feb 2026. Read: 21 and 22 Dec 2026.  
"your balance, transfer amounts, and transaction details remain private by default." "Observers: You can designate addresses (like auditors or regulators) who can decrypt your balance and transfer amounts"

**[Quant: What privacy really means for tokenised money](https://quant.network/perspectives/what-privacy-really-means-for-tokenised-money/)**  
Page date: 6 Nov 2026, modified 11 Nov. Read: 22 Dec 2026.  
Table by where trust sits: operator (ZKsync Prividium), counterparties (Canton), issuer or notary (Paladin Noto), key committee (Zama), mathematics (Aztec, Zeto, Zcash, Rayls Enygma: "Only the parties"). For Canton: "Nobody; each party sees its own share". For Zama: "Nobody, unless enough trustees collude; addresses stay public". Prividium's "operator can still read every balance"  
Not on the page: counterparty view of a balance; the auditor.

**[SUERF: Privacy in wholesale cross-border payments: Assessing Project Agorá (Policy Note 420)](https://www.suerf.org/publications/suerf-policy-notes-and-briefs/privacy-in-wholesale-cross-border-payments-assessing-project-agora/)**  
Page date: 10 Sep 2026. Read: 21 Dec 2026.  
Payment flows can reveal information "about an institution's own business, underlying clients, or liquidity positions." "These risks are amplified on DLT platforms shared by competing institutions."  
Not on the page: counterparty view of a balance.

## Also read, not quoted in the README

**[EthSystems: Private bonds: approaches](https://ethsystems.org/approaches/approach-private-bonds/)**  
Page date: last reviewed 13 Oct 2026. Read: 21 Dec 2026.  
FHE coprocessor (Zama, Fhenix): "Amounts only; addresses public"  
Not on the page: counterparty view of a balance.

**[EthSystems: Private trade settlement: approaches](https://ethsystems.org/approaches/approach-private-trade-settlement/)**  
Page date: last reviewed 11 Aug 2026. Read: 21 Dec 2026.  
"None of the cross-network options offers true atomic settlement."  
Not on the page: counterparty view of a balance.

**[Chainlink: Privacy-preserving settlement](https://chain.link/article/privacy-preserving-settlement)**  
Page date: 3 Mar 2026. Read: 21 Dec 2026.  
A party "could prove it has sufficient funds to settle a trade without revealing its total balance."  
Not on the page: a test or a live example.

**[Bundesbank, MAS: Project Simbolon report](https://www.mas.gov.sg/-/media/mas-media-library/development/fintech/project-simbolon/project-simbolon-report.pdf)**  
Page date: tests 10 Aug to 30 Oct 2026. Read: 21 Dec 2026.  
Proof of concept for payment against payment between two test ledgers, with DBS and Deutsche Bank.  
Not on the page: what the counterparty sees of a balance.

## On-chain

- Hash of the plan, the scripts and the hidden coins: [0xc6d2…8742](https://testnet-explorer.rayls.com/tx/0xc6d2e7fb12261bb72e8789d252adf413d983da587e0292ee9d453a5e27f38742), block 29,649,570, 21 December 2026, 22:54:24 UTC
- The DvP contract the Enygma testnet app uses: [0x6980…dd40](https://testnet-explorer.rayls.com/address/0x6980b68Ba0e43636dEcA7335360A8c2915acdd40)
- Test tokens: [tBOND](https://testnet-explorer.rayls.com/address/0xF8f72017BF56a06ab441f0f916f97D85848f77C5), [tCASH](https://testnet-explorer.rayls.com/address/0x1f3FD81de01D0BF13e4fE712E6D5d34347cb5aD7)
- The public baseline: [PublicDvp](https://testnet-explorer.rayls.com/address/0xBDA3dB4be850B2F74831715dd360e869b00d4441), source in `contracts/PublicDvp.sol`
- Every trade: transaction hashes in `data/rounds/`

## Code

- Local Private Network: [rayls-sovereign-cli](https://github.com/raylsnetwork/rayls-sovereign-cli) at commit c356f9211b168c643d8f25d26df709af7dc4dd92, image digests in `local/versions.txt`
- The commitment formula: [Enygma](https://github.com/raylsnetwork/Enygma), `enygma_dvp/src/core/utils.go`, `Erc20CommitmentV2`
