# Montra Listings

An independent, evidence-led status and readiness platform for assets entering the Montra ecosystem on Elysium.

## Product principle

**Nothing earns a verified status because somebody says so. It earns it because we can prove it.**

This is an independent community project. It is not an official Montra product, does not submit or approve listings, does not operate bridges, does not custody assets, and does not provide market-making services.

## Current implementation

- Verification-first homepage with an honest empty state (no fabricated listings or sample market data).
- Public verification methodology at `/methodology`.
- Initial domain types for listing candidates, sourced fields, evidence, confidence, and verification checks.
- No live RPC, indexer, registry, bridge, or market data connection yet.

## Data integrity model

Every candidate field is a `SourcedValue<T>` with:
- `value`
- `sourceType`
- `confidence` (`claimed`, `corroborated`, `verified`, `disputed`)
- `asOf`
- linked evidence IDs

Every evidence record stores its source, observation/check timestamps, claim, and what it actually proves. Confidence is per claim/field, not a single badge for an entire project.

Important semantics:
- Project submissions begin as **claimed**.
- **Not detected** means configured public checks found no evidence at the time checked; it does not prove an event never happened.
- Pool existence does not prove adequate liquidity.
- A project claim never proves Montra approval or official listing membership.
- Official membership requires an authoritative public Montra registry or equivalent source once available.

## Run locally

```bash
npm install
npm run dev
```

## Roadmap

1. [x] Remove illustrative listings and fabricated stage counts from the main explorer.
2. [x] Establish evidence/confidence domain model.
3. [x] Publish verification methodology and independent-product boundaries.
4. [ ] Confirm official public documentation, chain IDs, RPCs, registry and Listings contract addresses.
5. [ ] Build candidate submission and shareable project dossier.
6. [ ] Add read-only home-chain and Elysium token checks.
7. [ ] Add registry, bridge, Uniswap v4 and stage-event verification only after identifying authoritative contracts/events.
8. [ ] Add append-only evidence history, moderation and alerts.

## Stack

Next.js 15, React 19, TypeScript, custom CSS.
