import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const API_BASE = "https://montralaunch.com/api/api";
const CHAIN_ID = 99901;
const TIMEOUT_MS = 9000;

type Token = {
  address: string;
  name: string;
  symbol: string;
  imageUrl?: string | null;
  priceUsd?: string | number | null;
  marketCapUsd?: string | number | null;
  volume24hUsd?: string | number | null;
  holders?: number | null;
  swaps?: number | null;
  launchedAt?: number | null;
  lastTradeAt?: number | null;
  poolId?: string | null;
};

async function readJson(path: string): Promise<unknown> {
  const response = await fetch(`${API_BASE}${path}`, {
    method: "GET",
    headers: {
      accept: "application/json",
      "user-agent": "MontraListings/1.0 (independent read-only market discovery)",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`Montra public API returned HTTP ${response.status} for ${path}.`);
  }
  return response.json();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeToken(value: unknown): Token | null {
  if (!isRecord(value)) return null;
  const address = value.address;
  const name = value.name;
  const symbol = value.symbol;
  if (typeof address !== "string" || !/^0x[0-9a-f]{40}$/i.test(address)) return null;
  if (typeof name !== "string" || typeof symbol !== "string") return null;
  const numberOrNull = (input: unknown): number | null =>
    typeof input === "number" && Number.isFinite(input) ? input : null;
  const stringOrNumber = (input: unknown): string | number | null =>
    typeof input === "string" || (typeof input === "number" && Number.isFinite(input)) ? input : null;
  return {
    address,
    name,
    symbol,
    imageUrl: typeof value.imageUrl === "string" ? value.imageUrl : null,
    priceUsd: stringOrNumber(value.priceUsd),
    marketCapUsd: stringOrNumber(value.marketCapUsd),
    volume24hUsd: stringOrNumber(value.volume24hUsd),
    holders: numberOrNull(value.holders),
    swaps: numberOrNull(value.swaps),
    launchedAt: numberOrNull(value.launchedAt),
    lastTradeAt: numberOrNull(value.lastTradeAt),
    poolId: typeof value.poolId === "string" ? value.poolId : null,
  };
}

export async function GET() {
  try {
    const [configRaw, tokensRaw] = await Promise.all([
      readJson("/config"),
      readJson("/tokens?sort=new&limit=100"),
    ]);
    const statsRaw = await readJson("/stats").catch(() => null);

    if (!isRecord(configRaw) || Number(configRaw.chainId) !== CHAIN_ID) {
      return NextResponse.json({
        status: "unavailable",
        error: "The public Montra API did not confirm Elysium chain ID 99901. No records were returned.",
        checkedAt: new Date().toISOString(),
      }, { status: 502 });
    }
    if (!isRecord(tokensRaw) || !Array.isArray(tokensRaw.tokens)) {
      throw new Error("The Montra public token endpoint returned an unexpected response shape.");
    }

    const tokens = tokensRaw.tokens.map(normalizeToken).filter((token): token is Token => token !== null);
    const total = typeof tokensRaw.total === "number" && Number.isFinite(tokensRaw.total)
      ? tokensRaw.total
      : tokens.length;
    return NextResponse.json({
      status: "connected",
      source: "Montra Launch public REST API",
      sourceUrl: "https://montralaunch.com/docs/api",
      chainId: CHAIN_ID,
      checkedAt: new Date().toISOString(),
      returned: tokens.length,
      total,
      page: typeof tokensRaw.page === "number" ? tokensRaw.page : 1,
      pages: typeof tokensRaw.pages === "number" ? tokensRaw.pages : null,
      tokens,
      stats: isRecord(statsRaw) ? statsRaw : null,
      scope: "The token endpoint covers tokens launched through Montra Launch Elysium. These are public market-discovery records, not Montra Launch Listings registry entries or cross-chain listing approvals.",
      limitations: [
        "The Montra Launch Listings product documentation currently describes Listings as coming soon; this API does not expose a Listings registry or approval feed.",
        "A token appearing in this feed does not establish cross-chain representation, bridge backing, Montra Listings approval, market-maker participation, or a Listings lifecycle stage.",
        "Only the newest 100 token records are requested. The API total and page metadata are included so the visible sample is not presented as the full index.",
      ],
    }, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    return NextResponse.json({
      status: "unavailable",
      error: error instanceof Error ? error.message : "The Montra public data source could not be read.",
      checkedAt: new Date().toISOString(),
    }, {
      status: 502,
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  }
}
