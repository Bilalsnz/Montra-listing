import { NextRequest, NextResponse } from "next/server";
import { decodeSignedInteger } from "@/lib/evidence-engine.mjs";

const RPC_URL = process.env.ELYSIUM_RPC_URL || "https://rpc.elysium.kinetiq.xyz";
const CHAIN_ID = 99901;
const POOL_MANAGER = "0xe2e105d3f7209a9da11f83ccf3e7398a753823f1";
const STATE_VIEW = "0x27ed73ae0652fdcf71d6793412a7525f32be9dfe";
const LIQUIDITY_SELECTOR = "0xfa6793d5";
const TOPICS = {
  initialize: "0xdd466e674ea557f56295e2d0218a125ea4b4f0f6f3307b95f85e6110838d6438",
  modifyLiquidity: "0xf208f4912782fd25c7f114ca3723a2d5dd6f3bcc3ac8db5af63baa85f711d5ec",
  swap: "0x40e9cecb9f5f1f1c5b9c97dec2917b7ee92e57ba5563708daca94dd84ad7112f",
};
type RpcLog = { topics?: string[]; data?: string; blockNumber?: string; transactionHash?: string; logIndex?: string };
type RpcResponse = { result?: unknown; error?: { message?: string } };
const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
const HEX_RE = /^0x[0-9a-f]+$/i;
const word = (data: string, index: number) => data.slice(2 + index * 64, 2 + (index + 1) * 64);
const addressFromTopic = (value: string) => "0x" + value.slice(-40);
async function rpc(method: string, params: unknown[]): Promise<unknown> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(RPC_URL, {
        method: "POST", headers: { "content-type": "application/json", "accept": "application/json", "user-agent": "MontraListings/1.0" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        cache: "no-store", signal: AbortSignal.timeout(10000),
      });
      if ((response.status === 429 || response.status >= 500) && attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
        continue;
      }
      if (response.status === 429) throw new Error("Elysium RPC rate limited the request; retry later.");
      if (!response.ok) throw new Error("Elysium RPC returned an HTTP error.");
      const data = await response.json() as RpcResponse;
      if (data.error) {
        const message = data.error.message || "Elysium RPC request failed.";
        if (/rate limit|too many requests/i.test(message) && attempt < 2) {
          await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
          continue;
        }
        throw new Error(message);
      }
      if (!("result" in data)) throw new Error("Elysium RPC returned no result.");
      return data.result;
    } catch (error) {
      if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError") && attempt < 1) {
        await new Promise((resolve) => setTimeout(resolve, 200));
        continue;
      }
      throw error;
    }
  }
  throw new Error("Elysium RPC is temporarily unavailable; retry later.");
}
async function getLogs(from: bigint, to: bigint, topics: (string | null | string[])[]): Promise<RpcLog[]> {
  try {
    const result = await rpc("eth_getLogs", [{
      address: POOL_MANAGER, fromBlock: "0x" + from.toString(16), toBlock: "0x" + to.toString(16), topics,
    }]);
    if (!Array.isArray(result)) throw new Error("Elysium RPC returned malformed log data.");
    return result as RpcLog[];
  } catch (error) {
    // A rate limit is not a range-limit signal: do not amplify it by splitting.
    if (error instanceof Error && /rate limit|too many requests|temporarily unavailable|\b429\b/i.test(error.message)) throw error;
    // Providers impose different eth_getLogs range/result limits. Narrow the
    // requested range and retry rather than treating a wide-range rejection as no pools.
    if (from >= to) throw error;
    const midpoint = (from + to) / BigInt(2);
    const left = await getLogs(from, midpoint, topics);
    const right = await getLogs(midpoint + BigInt(1), to, topics);
    return [...left, ...right];
  }
}
export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || !("address" in body) || typeof body.address !== "string") {
      return NextResponse.json({ error: "Provide an Elysium token contract address." }, { status: 400 });
    }
    const address = body.address.trim();
    if (!ADDRESS_RE.test(address)) return NextResponse.json({ error: "Enter a valid 20-byte token address." }, { status: 400 });
    const chain = await rpc("eth_chainId", []);
    if (typeof chain !== "string" || Number.parseInt(chain, 16) !== CHAIN_ID) {
      return NextResponse.json({ error: "Configured RPC did not identify as Elysium chain 99901." }, { status: 502 });
    }
    const latestHex = await rpc("eth_blockNumber", []);
    if (typeof latestHex !== "string" || !HEX_RE.test(latestHex)) throw new Error("RPC returned an invalid latest block.");
    const latest = BigInt(latestHex);
    const requested = "fromBlock" in body && typeof body.fromBlock === "string" && HEX_RE.test(body.fromBlock)
      ? BigInt(body.fromBlock) : (latest > BigInt(5000) ? latest - BigInt(5000) : BigInt(0));
    if (requested > latest || latest - requested > BigInt(10000)) {
      return NextResponse.json({ error: "Choose a fromBlock within the latest 10,000 blocks." }, { status: 400 });
    }
    const addressTopic = "0x" + address.slice(2).toLowerCase().padStart(64, "0");
    const initialized = new Map<string, RpcLog>();
    for (let from = requested; from <= latest; from += BigInt(500)) {
      const to = from + BigInt(499) < latest ? from + BigInt(499) : latest;
      const [currency0, currency1] = await Promise.all([
        getLogs(from, to, [TOPICS.initialize, null, addressTopic]),
        getLogs(from, to, [TOPICS.initialize, null, null, addressTopic]),
      ]);
      for (const log of [...currency0, ...currency1]) {
        const id = log.topics?.[1];
        if (id && !initialized.has(id.toLowerCase())) initialized.set(id.toLowerCase(), log);
      }
    }
    const allPools = [...initialized.entries()];
    const selected = allPools.slice(0, 25);
    const poolIds = selected.map(([id]) => id);
    let liquidityLogs: RpcLog[] = [], swapLogs: RpcLog[] = [];
    if (poolIds.length) {
      for (let from = requested; from <= latest; from += BigInt(500)) {
        const to = from + BigInt(499) < latest ? from + BigInt(499) : latest;
        const [liquidity, swaps] = await Promise.all([
          getLogs(from, to, [TOPICS.modifyLiquidity, poolIds]),
          getLogs(from, to, [TOPICS.swap, poolIds]),
        ]);
        liquidityLogs.push(...liquidity);
        swapLogs.push(...swaps);
      }
    }
    const pools = await Promise.all(selected.map(async ([id, init]) => {
      const data = init.data || "0x";
      const poolLiquidity = liquidityLogs.filter((log) => log.topics?.[1]?.toLowerCase() === id);
      const poolSwaps = swapLogs.filter((log) => log.topics?.[1]?.toLowerCase() === id)
        .sort((a, b) => {
          const blockA = BigInt(a.blockNumber || "0x0"), blockB = BigInt(b.blockNumber || "0x0");
          if (blockA !== blockB) return blockA < blockB ? -1 : 1;
          const indexA = BigInt(a.logIndex || "0x0"), indexB = BigInt(b.logIndex || "0x0");
          return indexA < indexB ? -1 : indexA > indexB ? 1 : 0;
        });
      const lastSwap = poolSwaps.at(-1);
      const swapData = lastSwap?.data || "0x";
      let currentLiquidityRaw: string | null = null;
      let liquidityCheckStatus: "complete" | "failed" = "failed";
      try { const raw = await rpc("eth_call", [{ to: STATE_VIEW, data: LIQUIDITY_SELECTOR + id.slice(2) }, latestHex]); if (typeof raw !== "string" || !/^0x[0-9a-f]{64}$/i.test(raw)) throw new Error("Malformed StateView result."); currentLiquidityRaw = BigInt(raw).toString(); liquidityCheckStatus = "complete"; } catch { liquidityCheckStatus = "failed"; }
      let lastSwapTimestamp: number | null = null;
      if (lastSwap?.blockNumber) { try { const block = await rpc("eth_getBlockByNumber", [lastSwap.blockNumber, false]) as { timestamp?: string } | null; if (block?.timestamp && HEX_RE.test(block.timestamp)) lastSwapTimestamp = Number(BigInt(block.timestamp)); } catch { lastSwapTimestamp = null; } }
      const netLiquidityDelta = poolLiquidity.reduce((sum, log) => {
        try { return sum + BigInt(decodeSignedInteger(word(log.data || "0x", 2), 256)); } catch { return sum; }
      }, BigInt(0));
      return {
        poolId: id,
        currency0: addressFromTopic(init.topics?.[2] || "0x" + "0".repeat(64)),
        currency1: addressFromTopic(init.topics?.[3] || "0x" + "0".repeat(64)),
        fee: data.length >= 2 + 64 ? Number(BigInt("0x" + word(data, 0))) : null,
        tickSpacing: data.length >= 2 + 128 ? Number(BigInt(decodeSignedInteger(word(data, 1), 24))) : null,
        hooks: data.length >= 2 + 192 ? "0x" + word(data, 2).slice(-40) : null,
        initializedAtBlock: init.blockNumber || null,
        liquidityChangeEvents: poolLiquidity.length,
        netLiquidityDeltaFromEvents: netLiquidityDelta.toString(),
        lastSwap: lastSwap ? {
          blockNumber: lastSwap.blockNumber || null,
          transactionHash: lastSwap.transactionHash || null,
          amount0Raw: decodeSignedInteger(word(swapData, 0), 128),
          amount1Raw: decodeSignedInteger(word(swapData, 1), 128),
          activeLiquidityAtLastSwap: BigInt("0x" + word(swapData, 3)).toString(),
          fee: Number(BigInt("0x" + word(swapData, 5))), timestamp: lastSwapTimestamp,
        } : null,
        currentLiquidityRaw, liquidityCheckStatus,
      };
    }));
    let fromBlockTimestamp: number | null = null, latestBlockTimestamp: number | null = null;
    try { const [fromBlock, latestBlock] = await Promise.all([rpc("eth_getBlockByNumber", ["0x" + requested.toString(16), false]), rpc("eth_getBlockByNumber", [latestHex, false])]) as Array<{ timestamp?: string } | null>; if (fromBlock?.timestamp && HEX_RE.test(fromBlock.timestamp)) fromBlockTimestamp = Number(BigInt(fromBlock.timestamp)); if (latestBlock?.timestamp && HEX_RE.test(latestBlock.timestamp)) latestBlockTimestamp = Number(BigInt(latestBlock.timestamp)); } catch { /* missing timestamps mean incomplete coverage */ }
    const checkedAtSeconds = Math.floor(Date.now() / 1000);
    const coverageSeconds = fromBlockTimestamp !== null && latestBlockTimestamp !== null
      ? Math.max(0, latestBlockTimestamp - fromBlockTimestamp) : null;
    const windowComplete = coverageSeconds !== null &&
      fromBlockTimestamp! <= checkedAtSeconds - 7 * 86400 &&
      latestBlockTimestamp! >= checkedAtSeconds - 15 * 60;
    const coverage = {
      fromBlock: "0x" + requested.toString(16),
      toBlock: latestHex,
      blocksScanned: Number(latest - requested + BigInt(1)),
      fromTimestamp: fromBlockTimestamp,
      toTimestamp: latestBlockTimestamp,
      fromIso: fromBlockTimestamp === null ? null : new Date(fromBlockTimestamp * 1000).toISOString(),
      toIso: latestBlockTimestamp === null ? null : new Date(latestBlockTimestamp * 1000).toISOString(),
      durationSeconds: coverageSeconds,
      durationHours: coverageSeconds === null ? null : Math.round(coverageSeconds / 3600 * 100) / 100,
      sevenDayCoverageComplete: windowComplete,
    };
    return NextResponse.json({
      network: "Elysium", chainId: CHAIN_ID, address, poolManager: POOL_MANAGER,
      searchedFromBlock: "0x" + requested.toString(16), searchedToBlock: latestHex,
      coverage,
      poolCountDetected: allPools.length, resultsTruncated: allPools.length > selected.length,
      pools, checkedAt: new Date().toISOString(), windowComplete, fromBlockTimestamp, latestBlockTimestamp, stateView: STATE_VIEW,
      limitations: [
        "Only pools initialized in the searched block range and emitting from the documented Uniswap v4 PoolManager are included.",
        "The net liquidity delta is the sum of ModifyLiquidity event deltas, not a token amount, TVL, or proof of usable depth.",
        "Active liquidity is reported only as emitted in the latest Swap event; pools without a swap have no such observation.",
        "A pool does not prove token identity, bridge backing, ownership, or Montra approval. Hook behavior and token decimals are not evaluated.",
        "RPC log limits or failures cause the check to fail; no partial result is presented as complete.",
      ],
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to complete the Elysium v4 log check." }, { status: 502 });
  }
}
