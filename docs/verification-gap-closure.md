# Verification gap closure notes

## Seven-day history and block-range coverage

The v4 endpoint intentionally remains bounded to at most 10,000 inclusive Elysium blocks. It does not silently expand the range to a guessed seven-day block count. Every successful observation now includes:

- exact inclusive `fromBlock` and `toBlock` (hex and the existing searched-range fields);
- `blocksScanned`;
- block timestamps and ISO-8601 start/end times when both timestamp reads succeed;
- exact elapsed seconds/hours derived from those block timestamps;
- `sevenDayCoverageComplete`.

Seven-day time coverage is true only when the start block timestamp is at least 7×24 hours before the check time and the end block timestamp is within 15 minutes of the check time. Full seven-day scan coverage additionally requires that the pool result set is not truncated. Missing timestamps, stale end blocks, a shorter scan, or truncated pool results cannot establish an absence of swaps over seven days. The lifecycle engine therefore keeps absence-based Seeding at Unknown unless full coverage is demonstrated. A directly observed recent timestamped swap can still support Open when the separate active-liquidity conditions are met.

Two live Elysium measurements on 2026-12-29 each scanned 5,001 blocks: 0x1f94077–0x1f953ff over 1,382 seconds (10:44:22Z–11:07:24Z), and 0x1f94183–0x1f9550b over 1,356 seconds (10:46:09Z–11:08:45Z). That is about 22.6–23.0 minutes, or 3.62–3.69 blocks/second. At those observed rates, seven days would require roughly 2.19–2.23 million blocks; the exact 10,000-block maximum would cover about 45–46 minutes. This is a point-in-time cadence measurement, not a guarantee of constant block time. The exact required block count is therefore not hard-coded: every observation carries its own measured duration.

## Legacy v1 share links

The existing wire formats are intentionally unchanged:

- Dossier: `#dossier=<unpadded base64url(JSON)>`.
- Candidate profile: `#profile=<standard base64(JSON)>`, with `format=montra-listings-candidate-profile` and `version=1`.

The shared codec is used by both producers and readers. Fixed pre-existing v1 payload fixtures verify decoding and byte-for-byte encoding compatibility. Shared candidate snapshot evidence is still unsigned, user-controlled data; serialized `verified` confidence is downgraded to `claimed` on read. Historical event fields are retained for transparency.

## RPC timeout and failure behavior

All three RPC verifiers use a shared transport that passes a finite `AbortSignal.timeout` to fetch. The v4 route retains bounded retries for transient HTTP/rate-limit failures and a single timeout retry. Elysium and home-chain token routes fail the request when the provider times out or returns HTTP/JSON-RPC errors; the client only appends a Verified observation after a successful, strictly validated response. Failed rechecks are recorded as failures/Unknown, not as negative contract findings.

Automated tests force a timeout, HTTP error, JSON-RPC error, missing result, and valid result. These are deterministic transport tests; they do not claim a live provider outage was induced during a production request.

## Mobile verification boundary

Automated viewport/touch emulation is not a physical-device test. A real device pass remains required for human confirmation of touch feel, keyboard behavior, and browser-specific clipboard handling. Do not represent an emulated pass as a physical-device pass.
