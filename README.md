# Montra Listings

An independent, evidence-led status and readiness platform for assets entering the Montra ecosystem on Elysium.

## Product principle

**Nothing earns a verified status because somebody says so. It earns it because we can prove it.**

This is an independent community project. It is not an official Montra product, does not submit or approve listings, does not operate bridges, does not custody assets, and does not provide market-making services.

## Current implementation

- Verification-first homepage with an honest empty state (no fabricated listings or sample market data).
- Public verification methodology at `/methodology`.
- Project dossier builder at `/dossier`, with shareable URL-fragment dossiers and downloadable Markdown export.
- Read-only Elysium token check at `/api/verify/elysium-token`: verifies RPC chain ID 99901, contract bytecode, and available ERC-20 metadata.
- Read-only home-chain token check at `/api/verify/home-token`: supports Ethereum, BNB Smart Chain, Arbitrum One, Polygon, and Base through fixed RPC allowlists; verifies expected chain ID, bytecode, and available ERC-20 metadata.
- Bounded Uniswap v4 Elysium event check integrated into the local candidate ledger and shareable profiles as a historical market observation. It records searched block range, PoolManager, pool IDs, paired assets, fee, hooks, liquidity-event deltas and latest swap observations; it does not calculate TVL or certify usable depth.
- Candidate watchlist rechecks saved contract and v4 targets when the workspace is opened or returns to the foreground; successful observations append new block-pinned records and failed checks remain Unknown.\n- Lifecycle derivation requires a verified Elysium contract, a detected v4 pool, and current active liquidity from StateView. A timestamped swap observed within seven days can establish Open. Seeding requires a complete, untruncated seven-day window with no recent swap. Each v4 observation records the exact inclusive block range, number of blocks scanned, observed start/end block timestamps, and elapsed hours. The endpoint is capped at exactly 10,000 inclusive blocks; it reports full seven-day scan coverage only when the observed range reaches at least seven days before check time, ends within 15 minutes, and the pool result set is not truncated. A shorter scan is explicitly labeled with its actual duration and cannot establish a seven-day absence; lifecycle remains Unknown. Two live samples each scanned 5,001 blocks in 22m 36s–23m 02s, implying roughly 2.19–2.23 million blocks for seven days at the measured cadence; the cap would cover about 45–46 minutes.
- Typed listing-candidate, sourced-field, evidence, confidence, and verification-check domain models.
- Local candidate evidence ledger at the bottom of `/dossier`, with append-style evidence notes, readiness-area tags, dispute/supersede events, candidate filtering, JSON export/import, and browser-local storage. The timeline derives each evidence item's current disposition from its latest review event.
- Individual shareable candidate profiles at `/candidate/[slug]`, generated from a selected candidate in the ledger. Each URL contains a read-only snapshot of that candidate's evidence and local review history, grouped into readiness areas with an explicit evidence inventory and no automatic readiness score.
- Conservative confidence helpers; project-submitted information cannot independently become corroborated or verified.

## Data integrity model

Every candidate field is a `SourcedValue<T>` with:
- `value`
- `sourceType`
- `confidence` (`claimed`, `corroborated`, `verified`)
- `asOf`
- linked evidence IDs
- a separate evidence disposition (`active`, `disputed`, `superseded`)

Every evidence record stores its source, observation/check timestamps, claim, and what it actually proves. Confidence is per claim/field, not a single badge for an entire project.

Important semantics:
- Project submissions begin as **claimed**.
- **Not detected** means configured public checks found no evidence at the time checked; it does not prove an event never happened.
- Pool existence does not prove adequate liquidity.
- A project claim never proves Montra approval or official listing membership.
- Official membership requires an authoritative public Montra registry or equivalent source once available. Montra's public Listings documentation describes canonical HyperEVM-to-Elysium routing and lock/mint or burn/mint models, but that description alone does not establish a candidate's exact home/Elysium token mapping or backing. Per-token bridge verification remains unavailable until an authoritative mapping and independently reconcilable origin/destination evidence can be checked.

## Dossier privacy and limitations

The current dossier builder does not persist submissions to a server or send them to Montra. It creates a shareable URL fragment and a downloadable Markdown report. Anyone with the share link can read the encoded information, so users must not include confidential data. Candidate profile links are immutable snapshots encoded in the URL fragment; they do not update when the local ledger changes, and anyone with the link can read them. RPC observations carried by shared snapshots or imported JSON are downgraded to Claimed until re-run locally; snapshot contents are not signed. The candidate evidence ledger is also local-only: it uses this browser’s local storage and can be exported/imported as JSON. It is not tamper-proof, not a public candidate database, and not an official Montra record. All manually entered ledger items remain claimed; pasted transaction links are not independently verified.

The Elysium and supported home-chain checks are narrow public RPC reads pinned to a single block number and hash. Bytecode, optional ERC-20 symbol/decimals/totalSupply calls, and common EIP-1967 implementation/admin/beacon storage-slot reads use that same block tag. A missing or unreadable proxy slot is not proof that a contract is not proxied. It does not prove bridge backing, token ownership, official Montra registry membership, approval, liquidity, or market opening. The Elysium token and Uniswap v4 verification routes default to `https://rpc.elysium.kinetiq.xyz` and can be overridden with the server-only `ELYSIUM_RPC_URL`; RPC requests include a descriptive User-Agent and the endpoint must verify chain ID 99901 before returning a result.

## Run locally

```bash
npm install
npm run dev
```

## Roadmap

1. [x] Remove illustrative listings and fabricated stage counts from the main explorer.
2. [x] Establish evidence/confidence domain model and public methodology.
3. [x] Build local project dossier with share link and Markdown export.
4. [x] Add read-only Elysium ERC-20 contract/metadata check (chain ID 99901).
5. [x] Add read-only home-chain token checks using an explicit RPC allowlist for five EVM networks.
6. [ ] Confirm authoritative public Listings registry and contract addresses before adding automatic membership/stage detection.
7. [x] Add bounded Uniswap v4 verification using the authoritative Elysium PoolManager and StateView deployments and documented event/read interfaces.
8. [ ] Add candidate-specific bridge representation checks only after authoritative per-token route contracts and reconcilable backing evidence are published.
9. [x] Add a local append-style evidence timeline with JSON backup/restore.
10. [x] Add categorized evidence and individual shareable candidate readiness snapshots.
11. [ ] Add independent source adapters and claim-specific reproducible checks before any evidence can be elevated beyond claimed.
12. [ ] Add server-side candidate persistence, moderation, and alerts only after selecting a secure, no-cost storage and abuse-control design.

## Lifecycle rules

Lifecycle labels are app-defined research states, not Montra statuses. The selected candidate dossier derives a stage only from active, non-disputed evidence. A verified Elysium contract observation and a verified Uniswap v4 observation must refer to the exact same token address; each must be no more than 24 hours old. Every pool must independently identify the observed token as currency0 or currency1, and its current StateView liquidity read must have completed. Open additionally requires a timestamped swap within the last seven days and non-zero active liquidity reported by that swap. Seeding requires non-zero current pool liquidity and a complete, untruncated seven-day observation window with no recent swap. An empty pool scan can support Arriving only when its seven-day window is complete; the current bounded endpoint often cannot reach that duration, so an empty short scan remains Unknown. Stale, failed, mismatched, truncated, disputed, or incomplete evidence remains Unknown. A candidate with public project/announcement evidence but no matching Elysium pool observation may be shown as Arriving. These labels describe only this independent research model and never imply official Montra approval, registry membership, bridge backing, or usable market depth.

## Bridge verification boundary

Montra's public Listings documentation describes possible bridge routes and representation models (including lock-and-mint and burn-and-mint). It does not publish a universal mapping for every candidate token. The app therefore does not infer a bridge route or token equivalence from matching metadata. Candidate-specific mappings remain **Not independently established** unless an authoritative route-specific source and origin/destination evidence are available. Reference: https://montralaunch.com/docs/listings

## Uniswap v4 deployment reference

Uniswap's official deployment documentation lists Elysium (chain ID 99901) PoolManager `0xE2e105d3F7209A9DA11f83cCf3E7398a753823F1`, PositionManager `0x1d1C51b9d07fD27d36412A2b66CC23D19Eb3E518`, and StateView `0x27eD73aE0652fdCf71d6793412A7525f32bE9dfE`. These are reference addresses only. The bounded verifier reads pool initialization, liquidity-change and swap logs, then queries StateView for current active liquidity and block timestamps. Raw liquidity is not TVL or token-denominated depth. A pool's existence would not prove token identity, active liquidity, or usable market depth. Source: https://developers.uniswap.org/docs/protocols/v4/deployments

## Pre-deployment checklist

- [x] Automated Chromium mobile viewport checks at 360×844, 390×844, and 430×844 on `/`, `/methodology`, `/dossier`, and `/candidate/[slug]`; verify no horizontal overflow, failed routes, or client exceptions. A physical-device pass remains recommended.
- [x] Add fixed v1 dossier and candidate-profile share-link fixtures; retain the original base64url/standard-base64 encodings and downgrade shared RPC observations to Claimed.
- [x] Live Elysium RPC smoke test: chain ID 99901, latest block, PoolManager/StateView bytecode, StateView `getLiquidity(bytes32)` ABI read, block timestamp, and `eth_getLogs` response shape. Added deterministic forced-timeout, HTTP, JSON-RPC error, and missing-result tests for the shared RPC transport.
- [ ] Test the Uniswap v4 endpoint with a known pool and a token with no pool; confirm the searched block range is visible and RPC range/rate-limit failures are not presented as empty results.
- [x] Confirm no candidate is marked Seeding without a complete, untruncated seven-day scan; Open requires a directly observed recent timestamped swap and active liquidity. No bridge equivalence is inferred from metadata.
- [ ] Confirm shared profile URLs contain no confidential data. They are public, immutable URL-fragment snapshots.
- [ ] Keep `ELYSIUM_RPC_URL` server-side only. No private keys, wallet connection, transaction signing, paid API, database, or secret in client bundles.
- [x] CI tests, dependency audit, and production build are green on the audit branch; npm audit reports zero vulnerabilities.
- [ ] Confirm independent-project wording and no Montra approval/listing claims are implied.

## Stack

Next.js 15, React 19, TypeScript, custom CSS.
\n## Tests and release gates\n\n`npm test` runs deterministic evidence-comparison, signed ABI integer decoding, v4 response-validation and lifecycle-gate tests. `npm run typecheck` performs the TypeScript check. CI runs tests, type checking, the dependency audit and the production build. Automated Chromium viewport checks were run at 360×844, 390×844 and 430×844 against the homepage, dossier, methodology and a valid shared candidate snapshot; physical-device tap-through remains recommended.\n