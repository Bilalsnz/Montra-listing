# Public source register (research baseline)

Research snapshot: 28 December 2026. Re-check these sources before implementing contract-specific verification; addresses and product details can change.

## Montra Listings product

- Listings overview: https://montraxyz.com/listings
- Montra describes a staged process (Arriving → Seeding → Open), with projects bringing token inventory and market-making/liquidity preparation before a market opens.
- This is a product description, not a public feed of candidate approvals or pipeline state. Do not infer private approval status from the marketing page.

## Elysium network and read path

- Montra Elysium RPC documentation: https://montra.exchange/docs/rpc/
  - Chain ID: 99901.
  - RPC documented: https://rpc.montraxyz.com
  - The docs describe normal Elysium reads but a restricted Montra-related send path. This application is read-only and must never submit transactions.
- Montra Elysium guide: https://montra.exchange/docs/elysium/
  - Describes the HyperEVM ↔ Elysium canonical rollup bridge. Do not confuse this HYPE bridge route with a project's external token representation route.
- Montra contract registry documentation: https://montra.exchange/docs/contracts/
  - Montra describes registry-first address discovery and Uniswap v4 PoolManager as the venue for pools.
  - This does not, by itself, identify a published Listings-specific registry family or prove that future Listings contracts are live.

## Verification implications

1. Pin chain ID 99901 before accepting an Elysium RPC response as relevant.
2. Use RPC only for read methods. Do not add wallet connection or transaction submission.
3. Discover protocol addresses from the authoritative Montra registry when its address and relevant entries are publicly documented; do not hardcode guessed factory, hook, PoolManager, or Listings-family addresses.
4. Treat the canonical Elysium bridge for HYPE as distinct from arbitrary token bridge routes. Each candidate token needs its own route and contract mapping.
5. A Uniswap v4 pool or liquidity event is not proof of Montra Listings membership, market readiness, or adequate depth.
6. Keep "not detected" distinct from "does not exist"; indexer coverage and RPC history may be incomplete.
