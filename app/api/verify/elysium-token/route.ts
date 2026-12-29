import { NextRequest, NextResponse } from "next/server";

const RPC_URL = process.env.ELYSIUM_RPC_URL || "https://rpc.elysium.kinetiq.xyz";
const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
const SELECTORS = { symbol: "0x95d89b41", decimals: "0x313ce567", totalSupply: "0x18160ddd" };

type RpcResult = { result?: unknown; error?: { message?: string } };
const EIP1967_SLOTS = {
  implementation: "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc",
  admin: "0xb53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103",
  beacon: "0xa3f0ad74e5423aebfd80d3ef4346578335a9a72aeaee59ff6cb3582b35133d50",
} as const;
function slotAddress(value: unknown): string | null {
  if (typeof value !== "string" || !/^0x[0-9a-f]{64}$/i.test(value)) return null;
  const address = "0x" + value.slice(-40);
  return /^0x0{40}$/i.test(address) ? null : address;
}


async function rpc(method: string, params: unknown[]): Promise<unknown> {
  const response = await fetch(RPC_URL, {
    method: "POST", headers: { "content-type": "application/json", "accept": "application/json", "user-agent": "MontraListings/1.0" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store", signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw new Error("The configured Elysium RPC returned an HTTP error.");
  const data = await response.json() as RpcResult;
  if (data.error) throw new Error(data.error.message || "Elysium RPC request failed.");
  if (!("result" in data)) throw new Error("The configured Elysium RPC returned no result.");
  return data.result;
}

function decodeString(value: unknown): string | null {
  if (typeof value !== "string" || !/^0x[0-9a-f]*$/i.test(value) || value === "0x") return null;
  const raw = value.slice(2);
  try {
    if (raw.length >= 128) {
      const offset = Number(BigInt("0x" + raw.slice(0, 64))) * 2;
      if (!Number.isSafeInteger(offset) || offset < 0 || offset + 64 > raw.length) return null;
      const length = Number(BigInt("0x" + raw.slice(offset, offset + 64))) * 2;
      if (!Number.isSafeInteger(length) || length <= 0 || length > 4096 || offset + 64 + length > raw.length) return null;
      return Buffer.from(raw.slice(offset + 64, offset + 64 + length), "hex").toString("utf8").replace(/\0/g, "").trim() || null;
    }
    if (raw.length === 64) return Buffer.from(raw, "hex").toString("utf8").replace(/\0/g, "").trim() || null;
  } catch { return null; }
  return null;
}

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || !("address" in body) || typeof body.address !== "string") {
      return NextResponse.json({ error: "Provide a contract address." }, { status: 400 });
    }
    const address = body.address.trim();
    if (!ADDRESS_RE.test(address)) return NextResponse.json({ error: "Enter a valid 20-byte EVM contract address." }, { status: 400 });

    const chainHex = await rpc("eth_chainId", []);
    if (typeof chainHex !== "string" || !/^0x[0-9a-f]+$/i.test(chainHex) || Number.parseInt(chainHex, 16) !== 99901) {
      return NextResponse.json({ error: "The configured RPC did not identify itself as Elysium chain 99901. No token result was produced." }, { status: 502 });
    }

    const blockNumber = await rpc("eth_blockNumber", []);
    if (typeof blockNumber !== "string" || !/^0x[0-9a-f]+$/i.test(blockNumber)) throw new Error("Elysium RPC returned an invalid block number.");
    const block = await rpc("eth_getBlockByNumber", [blockNumber, false]) as { hash?: unknown } | null;
    if (!block || typeof block.hash !== "string" || !/^0x[0-9a-f]{64}$/i.test(block.hash)) throw new Error("Elysium RPC did not return a valid hash for the pinned block.");
    const blockHash = block.hash;
    const code = await rpc("eth_getCode", [address, blockNumber]);
    if (typeof code !== "string" || !/^0x[0-9a-f]*$/i.test(code)) throw new Error("Elysium RPC returned malformed contract bytecode.");

    const readSlot = async (slot: string): Promise<{ address: string | null; readable: boolean }> => {
      try {
        const value = await rpc("eth_getStorageAt", [address, slot, blockNumber]);
        if (typeof value !== "string" || !/^0x[0-9a-f]{64}$/i.test(value)) return { address: null, readable: false };
        return { address: slotAddress(value), readable: true };
      } catch { return { address: null, readable: false }; }
    };
    const [implementationRead, adminRead, beaconRead] = await Promise.all([
      readSlot(EIP1967_SLOTS.implementation), readSlot(EIP1967_SLOTS.admin), readSlot(EIP1967_SLOTS.beacon),
    ]);
    const proxy = {
      pattern: "eip1967" as const,
      implementation: implementationRead.address, admin: adminRead.address, beacon: beaconRead.address,
      readStatus: [implementationRead, adminRead, beaconRead].every((item) => item.readable) ? "complete" as const : "partial" as const,
    };
    const checkedAt = new Date().toISOString();
    if (code === "0x") return NextResponse.json({
      chainId: 99901, address, contractFound: false, checkedAt, blockNumber, blockHash, dataSource: RPC_URL, proxy,
      note: "No contract bytecode was returned at this address on Elysium at the pinned block. This does not prove the project has no representation on another route or chain.",
    });

    const safeCall = async (data: string): Promise<unknown> => {
      try { return await rpc("eth_call", [{ to: address, data }, blockNumber]); } catch { return null; }
    };
    const [symbolRaw, decimalsRaw, supplyRaw] = await Promise.all([
      safeCall(SELECTORS.symbol), safeCall(SELECTORS.decimals), safeCall(SELECTORS.totalSupply),
    ]);
    const asHex = (value: unknown) => typeof value === "string" && /^0x[0-9a-f]+$/i.test(value) ? value : null;
    const decimalsHex = asHex(decimalsRaw), supplyHex = asHex(supplyRaw);
    const decimals = decimalsHex ? Number(BigInt(decimalsHex)) : null;
    const totalSupplyRaw = supplyHex ? BigInt(supplyHex).toString() : null;
    return NextResponse.json({
      chainId: 99901, address, contractFound: true, symbol: decodeString(symbolRaw),
      decimals: decimals !== null && Number.isInteger(decimals) && decimals >= 0 && decimals <= 255 ? decimals : null,
      totalSupplyRaw, checkedAt, blockNumber, blockHash, dataSource: RPC_URL, proxy,
      note: "This confirms bytecode and any returned ERC-20 metadata at one pinned block only. It does not verify token ownership, bridge backing, Montra registry membership, listing approval, liquidity, or market status.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to complete the public Elysium read.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
