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


## Live multi-provider Elysium integration (29 December 2026)

Read-only JSON-RPC POST checks with `User-Agent: MontraListings/1.0`:

- `https://rpc.elysium.kinetiq.xyz`, `https://triport.io/public/elysium`, and `https://elysium.drpc.org` all returned chain ID `0x1863d` (99901), current block numbers, PoolManager bytecode (24,009 bytes), and StateView bytecode (3,531 bytes).
- All three providers returned the same StateView `getLiquidity(bytes32)` value for live pool `0x809bbd00c2e28a2e57be21a727eb61f8a87b9e903bba94dc402e366b3b30bd20`: `241272507257652905665246` raw active-liquidity units. Its currencies are native HYPE (zero address) and token `0x4a72aebf5c09f29b64cbf7506ca80c5e1c29cccc`.
- The app's production-built `/api/verify/uniswap-v4` route returned that pool for the token, including a timestamped swap, fee 0, tick spacing 200, one observed liquidity-change event, and a complete StateView read. Correct signed event decoding returned amount0 `-13067493071897847` and amount1 `224429077633551017445641` raw units. This is a market-data observation only, not bridge backing, Montra listing status, or a token-denominated depth calculation.
- The same route returned a successful empty result (`poolCountDetected: 0`, no error) for the no-pool control address `0x000000000000000000000000000000000000dEaD`.
- The Elysium token verifier independently returned bytecode present, symbol `XDC`, and 18 decimals for the observed token contract.
- The Montra-documented host `https://rpc.montraxyz.com` returned HTTP 405 to JSON-RPC POST requests and was not selected as the default. The Kinetiq endpoint remains the app default; the other two providers were used as independent cross-checks, not automatic failover.

The endpoint's bounded scan covers at most 10,000 blocks. The measured range was not a complete seven-day history, so `windowComplete` remained false. A recent block-timestamped swap can support Open; absence of a recent swap cannot support Seeding without separately established complete seven-day coverage.
