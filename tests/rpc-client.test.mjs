import test from "node:test";
import assert from "node:assert/strict";
import { rpcCall } from "../lib/rpc-client.mjs";

test("RPC transport passes a finite timeout signal and resolves valid JSON-RPC results", async () => {
  let captured;
  const result = await rpcCall("https://rpc.example", "eth_chainId", [], {
    timeoutMs: 25,
    fetchImpl: async (_url, init) => { captured = init.signal; return { ok: true, json: async () => ({ jsonrpc: "2.0", id: 1, result: "0x1863d" }) }; },
  });
  assert.equal(result, "0x1863d");
  assert.ok(captured instanceof AbortSignal);
});
test("forced RPC timeout rejects instead of hanging or returning a verification result", async () => {
  // Node 20 implements AbortSignal.timeout with an unref'ed timer. Keep the
  // test process alive long enough for that timer to fire, just as a real
  // in-flight network socket would keep the event loop alive in production.
  const keepAlive = setTimeout(() => {}, 100);
  try {
    await assert.rejects(
      rpcCall("https://rpc.example", "eth_chainId", [], {
        timeoutMs: 5,
        fetchImpl: (_url, init) => new Promise((_resolve, reject) => {
          init.signal.addEventListener("abort", () => reject(new DOMException("The operation timed out", "TimeoutError")), { once: true });
        }),
      }),
      /timed out|abort/i,
    );
  } finally {
    clearTimeout(keepAlive);
  }
});
test("RPC HTTP, JSON-RPC and missing-result failures reject", async () => {
  await assert.rejects(rpcCall("https://rpc.example", "eth_chainId", [], { fetchImpl: async () => ({ ok: false, json: async () => ({}) }) }), /HTTP error/);
  await assert.rejects(rpcCall("https://rpc.example", "eth_chainId", [], { fetchImpl: async () => ({ ok: true, json: async () => ({ error: { message: "provider down" } }) }) }), /provider down/);
  await assert.rejects(rpcCall("https://rpc.example", "eth_chainId", [], { fetchImpl: async () => ({ ok: true, json: async () => ({}) }) }), /no result/);
});
