// Shared JSON-RPC transport. AbortSignal.timeout is passed to fetch so a stalled
// provider rejects instead of leaving a verification request pending indefinitely.
export async function rpcCall(url, method, params, { timeoutMs = 9000, fetchImpl = fetch } = {}) {
  const response = await fetchImpl(url, {
    method: "POST",
    headers: { "content-type": "application/json", "accept": "application/json", "user-agent": "MontraListings/1.0" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) { const error = new Error("The configured public RPC returned an HTTP error."); error.status = response.status; throw error; }
  const data = await response.json();
  if (data?.error) throw new Error(typeof data.error.message === "string" ? data.error.message : "Public RPC request failed.");
  if (!data || !("result" in data)) throw new Error("Public RPC returned no result.");
  return data.result;
}
