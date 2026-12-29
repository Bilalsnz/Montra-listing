import { NextRequest, NextResponse } from "next/server";

const RPC_URL = process.env.ELYSIUM_RPC_URL || "https://rpc.montraxyz.com";
const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
const SELECTORS = {
  symbol: "0x95d89b41",
  decimals: "0x313ce567",
  totalSupply: "0x18160ddd",
};

type RpcResult = { result?: string; error?: { message?: string } };

async function rpc(method: string, params: unknown[]) {
  const response = await fetch(RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw new Error("The configured Elysium RPC returned an HTTP error.");
  const data = (await response.json()) as RpcResult;
  if (data.error) throw new Error(data.error.message || "Elysium RPC request failed.");
  return data.result ?? null;
}

function decodeString(hex: string | null): string | null {
  if (!hex || hex === "0x") return null;
  const raw = hex.slice(2);
  try {
    // ABI dynamic string: offset, length, UTF-8 bytes.
    if (raw.length >= 128) {
      const offset = Number(BigInt("0x" + raw.slice(0, 64))) * 2;
      const length = Number(BigInt("0x" + raw.slice(offset, offset + 64))) * 2;
      if (Number.isFinite(length) && length > 0 && length < 2048) {
        const bytes = raw.slice(offset + 64, offset + 64 + length);
        const decoded = Buffer.from(bytes, "hex").toString("utf8").replace(/\0/g, "").trim();
        if (decoded) return decoded;
      }
    }
    // Some ERC-20s return bytes32 for symbol.
    if (raw.length === 64) {
      const decoded = Buffer.from(raw, "hex").toString("utf8").replace(/\0/g, "").trim();
      return decoded || null;
    }
  } catch { return null; }
  return null;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as { address?: string };
    const address = body.address?.trim();
    if (!address || !ADDRESS_RE.test(address)) {
      return NextResponse.json({ error: "Enter a valid 20-byte EVM contract address." }, { status: 400 });
    }

    const chainHex = await rpc("eth_chainId", []) as string | null;
    if (!chainHex || Number.parseInt(chainHex, 16) !== 99901) {
      return NextResponse.json({ error: "The configured RPC did not identify itself as Elysium chain 99901. No token result was produced." }, { status: 502 });
    }

    const code = await rpc("eth_getCode", [address, "latest"]) as string | null;
    if (!code || code === "0x") {
      return NextResponse.json({
        chainId: 99901,
        address,
        contractFound: false,
        checkedAt: new Date().toISOString(),
        note: "No contract bytecode was returned at this address on Elysium. This does not prove the project has no representation on another route or chain.",
      });
    }

    // Optional ERC-20 metadata methods can revert independently on non-standard
    // contracts. Preserve successful reads instead of failing the whole report.
    const safeCall = async (data: string) => {
      try {
        return await rpc("eth_call", [{ to: address, data }, "latest"]);
      } catch {
        return null;
      }
    };
    const [symbolRaw, decimalsRaw, supplyRaw] = await Promise.all([
      safeCall(SELECTORS.symbol),
      safeCall(SELECTORS.decimals),
      safeCall(SELECTORS.totalSupply),
    ]);

    const decimalsHex = decimalsRaw as string | null;
    const supplyHex = supplyRaw as string | null;
    const decimals = decimalsHex && decimalsHex !== "0x" ? Number(BigInt(decimalsHex)) : null;
    const supply = supplyHex && supplyHex !== "0x" ? BigInt(supplyHex).toString() : null;

    return NextResponse.json({
      chainId: 99901,
      address,
      contractFound: true,
      symbol: decodeString(symbolRaw as string | null),
      decimals: decimals !== null && Number.isInteger(decimals) && decimals >= 0 && decimals <= 255 ? decimals : null,
      totalSupplyRaw: supply,
      checkedAt: new Date().toISOString(),
      note: "This confirms contract bytecode and any returned ERC-20 metadata only. It does not verify token ownership, bridge backing, Montra registry membership, listing approval, liquidity, or market status.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to complete the public Elysium read.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
