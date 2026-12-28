import { NextRequest, NextResponse } from "next/server";

const NETWORKS = {
  ethereum: { chainId: 1, name: "Ethereum", rpc: "https://ethereum-rpc.publicnode.com" },
  bsc: { chainId: 56, name: "BNB Smart Chain", rpc: "https://bsc-rpc.publicnode.com" },
  arbitrum: { chainId: 42161, name: "Arbitrum One", rpc: "https://arbitrum-one-rpc.publicnode.com" },
  polygon: { chainId: 137, name: "Polygon", rpc: "https://polygon-bor-rpc.publicnode.com" },
  base: { chainId: 8453, name: "Base", rpc: "https://base-rpc.publicnode.com" },
} as const;

const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
const SELECTORS = { symbol: "0x95d89b41", decimals: "0x313ce567", totalSupply: "0x18160ddd" };

type NetworkKey = keyof typeof NETWORKS;
type RpcResult = { result?: string; error?: { message?: string } };

async function rpc(url: string, method: string, params: unknown[]) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw new Error("The selected public RPC returned an HTTP error.");
  const data = (await response.json()) as RpcResult;
  if (data.error) throw new Error(data.error.message || "Public RPC request failed.");
  return data.result ?? null;
}

function decodeSymbol(hex: string | null): string | null {
  if (!hex || hex === "0x") return null;
  const raw = hex.slice(2);
  try {
    if (raw.length >= 128) {
      const offset = Number(BigInt("0x" + raw.slice(0, 64))) * 2;
      const length = Number(BigInt("0x" + raw.slice(offset, offset + 64))) * 2;
      if (Number.isFinite(length) && length > 0 && length < 2048) {
        const value = Buffer.from(raw.slice(offset + 64, offset + 64 + length), "hex").toString("utf8").replace(/\0/g, "").trim();
        if (value) return value;
      }
    }
    if (raw.length === 64) return Buffer.from(raw, "hex").toString("utf8").replace(/\0/g, "").trim() || null;
  } catch { return null; }
  return null;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as { network?: string; address?: string };
    const network = body.network?.toLowerCase() as NetworkKey | undefined;
    const address = body.address?.trim();
    if (!network || !(network in NETWORKS)) {
      return NextResponse.json({ error: "Choose one of the supported home networks: Ethereum, BNB Smart Chain, Arbitrum One, Polygon, or Base." }, { status: 400 });
    }
    if (!address || !ADDRESS_RE.test(address)) {
      return NextResponse.json({ error: "Enter a valid 20-byte EVM token contract address." }, { status: 400 });
    }

    const selected = NETWORKS[network];
    const chainHex = await rpc(selected.rpc, "eth_chainId", []) as string | null;
    if (!chainHex || Number.parseInt(chainHex, 16) !== selected.chainId) {
      return NextResponse.json({ error: "The selected RPC did not return the expected chain ID. No token result was produced." }, { status: 502 });
    }

    const code = await rpc(selected.rpc, "eth_getCode", [address, "latest"]) as string | null;
    if (!code || code === "0x") {
      return NextResponse.json({
        network: selected.name, chainId: selected.chainId, address, contractFound: false,
        checkedAt: new Date().toISOString(),
        note: "No contract bytecode was returned at this address on the selected network at check time. This does not rule out another address or representation route.",
      });
    }

    const safeCall = async (data: string) => {
      try { return await rpc(selected.rpc, "eth_call", [{ to: address, data }, "latest"]); }
      catch { return null; }
    };
    const [symbolRaw, decimalsRaw, supplyRaw] = await Promise.all([
      safeCall(SELECTORS.symbol), safeCall(SELECTORS.decimals), safeCall(SELECTORS.totalSupply),
    ]);
    const decimalsHex = decimalsRaw as string | null;
    const supplyHex = supplyRaw as string | null;
    const decimals = decimalsHex && decimalsHex !== "0x" ? Number(BigInt(decimalsHex)) : null;
    const totalSupplyRaw = supplyHex && supplyHex !== "0x" ? BigInt(supplyHex).toString() : null;

    return NextResponse.json({
      network: selected.name, chainId: selected.chainId, address, contractFound: true,
      symbol: decodeSymbol(symbolRaw as string | null),
      decimals: decimals !== null && Number.isInteger(decimals) && decimals >= 0 && decimals <= 255 ? decimals : null,
      totalSupplyRaw, checkedAt: new Date().toISOString(),
      note: "This confirms bytecode and any returned ERC-20 metadata only. It does not prove token ownership, supply backing, bridge integrity, Montra registry membership, listing approval, liquidity, or market status.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to complete the public home-chain read.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
