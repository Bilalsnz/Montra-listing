# Public source register (research baseline)

Research snapshot: 28 December 2026. Re-check these sources before implementing contract-specific verification; addresses and product details can change.

## Montra Listings product

- Listings overview: https://montraxyz.com/listings
- Montra describes a staged process (Arriving → Seeding → Open), with projects bringing token inventory and market-making/liquidity preparation before a market opens.
- This is a product description, not a public feed of candidate approvals or pipeline state. Do not infer private approval status from the marketing page.

## Elysium network and read path

- Montra Elysium RPC documentation: https://montra.exchange/docs/rpc/
  - Chain ID: 99901.
  - Montra docs list `https://rpc.montraxyz.com`; an HTTP JSON-RPC POST to that host returned 405 during the 29 December 2026 pre-deployment check. The app therefore defaults to Kinetiq’s public Elysium endpoint `https://rpc.elysium.kinetiq.xyz`, while the Elysium token-check route permits an explicit `ELYSIUM_RPC_URL` override.
  - The application is read-only and must never submit transactions.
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

## Bridge mapping outcome (29 December 2026)

The official Listings page describes a partner-mediated one-for-one bridge route from supported home chains to Elysium, followed by a Uniswap v4 market. It does not publish per-token origin/destination contract pairs, route-specific bridge contract addresses, event schemas, reserve/escrow addresses, or candidate-level backing attestations. No candidate mapping can therefore be independently established from this source alone. Required evidence: official route/partner documentation naming both contracts and chain IDs; verified token contracts on both chains; route-specific lock/mint or burn/mint events; independently reconcilable amounts and supply/reserve records. Until then display **Not independently established**. Matching metadata is not proof. Source: https://montralaunch.com/docs/listings

## Current liquidity and lifecycle source

Uniswap documents StateView as the off-chain interface for current pool state and `getLiquidity(bytes32)` as current active pool liquidity. The Elysium StateView address is listed in the official deployment table. The app records the raw liquidity integer and block timestamp; it does not convert it to TVL or token-denominated depth. Sources: https://developers.uniswap.org/docs/protocols/v4/guides/state-view and https://developers.uniswap.org/docs/protocols/v4/deployments


## Live Elysium RPC smoke test (29 December 2026)

Checked at 2026-12-29T10:11:57Z against `https://rpc.elysium.kinetiq.xyz` using JSON-RPC POST requests with a descriptive User-Agent:

- `eth_chainId`: `0x1863d` (99901), matched.
- `eth_blockNumber`: `0x1f91519`.
- `eth_getCode`: PoolManager returned 24,009 bytes; StateView returned 3,531 bytes.
- `eth_call` using the documented StateView `getLiquidity(bytes32)` selector `0xfa6793d5` returned a valid 32-byte zero value for the zero pool ID (ABI/read-path smoke test only; not a real pool liquidity assertion).
- `eth_getBlockByNumber`: latest block number and timestamp returned.
- `eth_getLogs`: Initialize-topic query across the latest 10 blocks returned a valid empty array.

The endpoint returned HTTP 403 to requests without a User-Agent and HTTP 200 when a User-Agent was supplied. The application RPC clients now send `MontraListings/1.0`. These checks validate RPC connectivity, chain identity, deployed contract bytecode, StateView ABI access, block reads, and log-query response shape; they do not prove any candidate token mapping or pool liquidity.


## Live Elysium RPC smoke test (29 December 2026)

Checked at 2026-12-29T10:11:57Z against `https://rpc.elysium.kinetiq.xyz` using JSON-RPC POST requests with a descriptive User-Agent:

- `eth_chainId`: `0x1863d` (99901), matched.
- `eth_blockNumber`: `0x1f91519`.
- `eth_getCode`: PoolManager returned 24,009 bytes; StateView returned 3,531 bytes.
- `eth_call` using the documented StateView `getLiquidity(bytes32)` selector `0xfa6793d5` returned a valid 32-byte zero value for the zero pool ID (ABI/read-path smoke test only; not a real pool liquidity assertion).
- `eth_getBlockByNumber`: latest block number and timestamp returned.
- `eth_getLogs`: Initialize-topic query across the latest 10 blocks returned a valid empty array.

The endpoint returned HTTP 403 to requests without a User-Agent and HTTP 200 when a User-Agent was supplied. The application RPC clients now send `MontraListings/1.0`. These checks validate RPC connectivity, chain identity, deployed contract bytecode, StateView ABI access, block reads, and log-query response shape; they do not prove any candidate token mapping or pool liquidity.
