"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { validateV4Observation, compareObservations, deriveLifecycle } from "../../lib/evidence-engine.mjs";
import { encodeBase64Json } from "../../lib/share-codec.mjs";

type V4Pool = { poolId: string; currency0: string; currency1: string; fee: number | null; tickSpacing: number | null; hooks: string | null; initializedAtBlock: string | null; liquidityChangeEvents: number; netLiquidityDeltaFromEvents: string; currentLiquidityRaw: string | null; liquidityCheckStatus: "complete" | "failed"; lastSwap: null | { blockNumber: string | null; transactionHash: string | null; amount0Raw: string; amount1Raw: string; activeLiquidityAtLastSwap: string; fee: number; timestamp: number | null } };
type V4Observation = { network: "Elysium"; chainId: 99901; address: string; poolManager: string; searchedFromBlock: string; searchedToBlock: string; checkedAt: string; poolCountDetected: number; resultsTruncated: boolean; pools: V4Pool[]; windowComplete: boolean; fromBlockTimestamp: number | null; latestBlockTimestamp: number | null; coverage?: { blocksScanned: number; fromIso: string | null; toIso: string | null; durationSeconds: number | null; durationHours: number | null; sevenDayCoverageComplete: boolean }; stateView: string; limitations: string[] };
type EvidenceEvent = {
  id: string;
  candidate: string;
  action: "evidence_added" | "status_changed";
  claim: string;
  sourceUrl: string;
  sourceType: "project_submission" | "official_announcement" | "public_api" | "onchain" | "manual_review";
  proves: string;
  disposition: "active" | "disputed" | "superseded";
  confidence: "claimed" | "verified";
  v4?: V4Observation; verification?: { method: "elysium_rpc" | "home_chain_rpc"; network: string; chainId: number; address: string; contractFound: boolean; checkedAt: string; blockNumber?: string; blockHash?: string; dataSource?: string; proxy?: { pattern: "eip1967"; implementation: string | null; admin: string | null; beacon: string | null; readStatus?: "complete" | "partial" }; symbol: string | null; decimals: number | null; totalSupplyRaw: string | null };
  createdAt: string;
  relatedEventId?: string;
  checkFailure?: { checkedAt: string; method: string; reason: string };
  area?: "project_identity" | "home_token" | "elysium_representation" | "bridge_route" | "inventory" | "market_maker" | "liquidity" | "trading_status" | "general";
};

const STORAGE_KEY = "montra-listings:evidence-ledger:v1";
const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
const MAX_EVENTS = 5000;
function validSourceUrl(value: string) {
  if (value === "") return true;
  if (value.length > 2048) return false;
  try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password; }
  catch { return false; }
}
const sourceLabels: Record<EvidenceEvent["sourceType"], string> = {
  project_submission: "Project submission",
  official_announcement: "Official public announcement",
  public_api: "Public API",
  onchain: "On-chain reference supplied",
  manual_review: "Manual review note",
};

function isEvent(value: unknown): value is EvidenceEvent {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<EvidenceEvent>;
  const baseValid = typeof item.id === "string" && item.id.length <= 128 && typeof item.candidate === "string" && item.candidate.length > 0 && item.candidate.length <= 120 &&
    (item.action === "evidence_added" || item.action === "status_changed") &&
    typeof item.claim === "string" && item.claim.length <= 2000 && typeof item.createdAt === "string" && !Number.isNaN(Date.parse(item.createdAt)) &&
    ["active", "disputed", "superseded"].includes(String(item.disposition)) &&
    ["project_submission", "official_announcement", "public_api", "onchain", "manual_review"].includes(String(item.sourceType)) &&
    typeof item.sourceUrl === "string" && validSourceUrl(item.sourceUrl) &&
    typeof item.proves === "string" && item.proves.length <= 2000 &&
    (item.relatedEventId === undefined || typeof item.relatedEventId === "string");
  if (!baseValid) return false;
  if (item.confidence === "claimed") return true;
  if (item.confidence !== "verified" || item.action !== "evidence_added" || !item.verification) return false;
  const v = item.verification;
  if (!["elysium_rpc", "home_chain_rpc"].includes(v.method) ||
      typeof v.network !== "string" || !Number.isInteger(v.chainId) ||
      !/^0x[0-9a-fA-F]{40}$/.test(v.address) || typeof v.contractFound !== "boolean" ||
      typeof v.checkedAt !== "string" || Number.isNaN(Date.parse(v.checkedAt)) ||
      (v.symbol !== null && typeof v.symbol !== "string") ||
      (v.decimals !== null && !Number.isInteger(v.decimals)) ||
      (v.totalSupplyRaw !== null && (typeof v.totalSupplyRaw !== "string" || !/^\d+$/.test(v.totalSupplyRaw))) ||
      (v.blockNumber !== undefined && !/^0x[0-9a-f]+$/i.test(v.blockNumber)) ||
      (v.blockHash !== undefined && !/^0x[0-9a-f]{64}$/i.test(v.blockHash)) ||
      (v.dataSource !== undefined && typeof v.dataSource !== "string")) return false;
  if (v.proxy) {
    if (v.proxy.pattern !== "eip1967" || (v.proxy.readStatus !== undefined && !["complete", "partial"].includes(v.proxy.readStatus))) return false;
    for (const address of [v.proxy.implementation, v.proxy.admin, v.proxy.beacon]) {
      if (address !== null && !/^0x[0-9a-f]{40}$/i.test(address)) return false;
    }
  }
  return true;
}

export default function CandidateLedger() {
  const [events, setEvents] = useState<EvidenceEvent[]>([]);
  const eventsRef = useRef<EvidenceEvent[]>([]);
  const [ready, setReady] = useState(false);
  const [candidate, setCandidate] = useState("");
  const [claim, setClaim] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceType, setSourceType] = useState<EvidenceEvent["sourceType"]>("project_submission");
  const [proves, setProves] = useState("");
  const [message, setMessage] = useState("");
  const [selectedCandidate, setSelectedCandidate] = useState("all");
  const [area, setArea] = useState<NonNullable<EvidenceEvent["area"]>>("general");
  const [checkCandidate, setCheckCandidate] = useState("");
  const [checkNetwork, setCheckNetwork] = useState("elysium");
  const [checkAddress, setCheckAddress] = useState("");
  const [checkBusy, setCheckBusy] = useState(false);
  const [v4Busy, setV4Busy] = useState(false);
  const [writeKey, setWriteKey] = useState("");
  const [sharedRevision, setSharedRevision] = useState<string | null>(null);
  const [sharedLoaded, setSharedLoaded] = useState(false);
  const [sharedStatus, setSharedStatus] = useState("Connecting to shared ledger…");

  useEffect(() => { eventsRef.current = events; }, [events]);

  useEffect(() => {
    let cancelled = false;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) setEvents(parsed.filter(isEvent));
      }
      setWriteKey(sessionStorage.getItem("montra-listings:ledger-write-key") || "");
    } catch { setMessage("The local backup could not be read."); }
    fetch("/api/ledger", { cache: "no-store" }).then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Shared storage is not configured.");
      if (!Array.isArray(data.events) || typeof data.revision !== "string") throw new Error("Shared ledger returned an invalid response.");
      if (cancelled) return;
      const remote = (data.events as unknown[]).filter(isEvent);
      const localRaw = localStorage.getItem(STORAGE_KEY);
      const local = localRaw ? (JSON.parse(localRaw) as unknown[]).filter(isEvent) : [];
      const merged = [...new Map([...remote, ...local].map((event) => [event.id, event])).values()];
      setEvents(merged);
      setSharedRevision(data.revision);
      setSharedStatus("Shared ledger connected · " + remote.length + " server records");
    }).catch((error) => {
      if (!cancelled) setSharedStatus(error instanceof Error ? error.message : "Shared ledger unavailable; using local backup.");
    }).finally(() => { if (!cancelled) { setReady(true); setSharedLoaded(true); } });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(events)); }
    catch { setMessage("Browser backup is full or unavailable. Export your ledger."); }
  }, [events, ready]);

  useEffect(() => {
    if (!ready || !sharedLoaded || !writeKey || !sharedRevision) return;
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/ledger", {
          method: "PUT",
          headers: { "content-type": "application/json", "x-ledger-write-key": writeKey },
          body: JSON.stringify({ events, revision: sharedRevision }),
        });
        const data = await response.json();
        if (response.status === 409 && Array.isArray(data.events)) {
          setEvents((current) => [...new Map([...(data.events as EvidenceEvent[]), ...current].map((event) => [event.id, event])).values()]);
          setSharedRevision(typeof data.revision === "string" ? data.revision : null);
          setSharedStatus("Another device updated the ledger. Changes merged; saving again.");
          return;
        }
        if (!response.ok) throw new Error(data.error || "Shared save failed.");
        setSharedRevision(data.revision);
        setSharedStatus("Shared ledger saved · " + data.count + " records");
      } catch (error) {
        setSharedStatus(error instanceof Error ? error.message : "Shared save failed.");
      }
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [events, ready, sharedLoaded, writeKey, sharedRevision]);

  const candidates = useMemo(() => [...new Set(events.map((event) => event.candidate))].sort(), [events]);
  const latestDisposition = useMemo(() => {
    const latest = new Map<string, EvidenceEvent["disposition"]>();
    for (const event of events) {
      if (event.action === "status_changed" && event.relatedEventId) latest.set(event.relatedEventId, event.disposition);
    }
    return latest;
  }, [events]);
  const selectedLifecycle = useMemo(() => selectedCandidate === "all" ? null : deriveLifecycle(events.filter((event) => event.candidate === selectedCandidate), Date.now()), [events, selectedCandidate]);
  const visibleEvents = useMemo(
    () => [...events].filter((event) => selectedCandidate === "all" || event.candidate === selectedCandidate).reverse(),
    [events, selectedCandidate],
  );

  function append(event: Omit<EvidenceEvent, "id" | "createdAt" | "confidence">): EvidenceEvent {
    const entry: EvidenceEvent = {
      ...event,
      id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `ev-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      createdAt: new Date().toISOString(),
      confidence: "claimed",
    };
    setEvents((current) => [...current, entry]);
    return entry;
  }

  function addEvidence(event: React.FormEvent) {
    event.preventDefault();
    const name = candidate.trim();
    const text = claim.trim();
    if (!name || !text) { setMessage("Add a candidate name and a claim first."); return; }
    if (sourceUrl && !/^https:\/\//i.test(sourceUrl.trim())) { setMessage("Source links must use https://."); return; }
    const entry = append({ candidate: name, action: "evidence_added", claim: text, sourceUrl: sourceUrl.trim(), sourceType, proves: proves.trim(), disposition: "active", area });
    setClaim(""); setSourceUrl(""); setProves("");
    setMessage("Saving evidence note to the shared ledger…");
    fetch("/api/ledger", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ event: entry }) })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Shared save failed.");
        if (typeof data.revision === "string") setSharedRevision(data.revision);
        setSharedStatus("Shared ledger saved · " + data.count + " server records");
        setMessage("Evidence note saved to the shared ledger. It remains Claimed until independently checked.");
      })
      .catch((error) => setMessage((error instanceof Error ? error.message : "Shared save failed.") + " Your browser backup is retained."));
  }

  function changeStatus(event: EvidenceEvent, disposition: EvidenceEvent["disposition"]) {
    if (event.action !== "evidence_added" || latestDisposition.has(event.id)) return;
    append({
      candidate: event.candidate, action: "status_changed",
      claim: `Disposition changed to ${disposition} for evidence ${event.id}`,
      sourceUrl: "", sourceType: "manual_review", proves: "Records a local review decision; it does not independently establish or refute the underlying claim.",
      disposition, relatedEventId: event.id, area: event.area ?? "general",
    });
    setMessage("A new status event was appended. Earlier entries remain in the timeline.");
  }

  async function runContractCheck(event: React.FormEvent) {
    event.preventDefault();
    const name = checkCandidate.trim();
    const address = checkAddress.trim();
    if (!name) { setMessage("Enter the candidate name for this check."); return; }
    if (!/^0x[0-9a-fA-F]{40}$/.test(address)) { setMessage("Enter a valid 20-byte EVM contract address."); return; }
    setCheckBusy(true);
    setMessage("");
    try {
      const isElysium = checkNetwork === "elysium";
      const response = await fetch(isElysium ? "/api/verify/elysium-token" : "/api/verify/home-token", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(isElysium ? { address } : { network: checkNetwork, address }),
        signal: AbortSignal.timeout(20000),
      });
      const data: unknown = await response.json();
      if (!response.ok) throw new Error(data && typeof data === "object" && "error" in data && typeof data.error === "string" ? data.error : "Public contract check failed.");
      if (!data || typeof data !== "object") throw new Error("The verifier returned an invalid response.");
      const result = data as Record<string, unknown>;
      const expectedChainId = isElysium ? 99901 : ({ ethereum: 1, bsc: 56, arbitrum: 42161, polygon: 137, base: 8453 } as Record<string, number>)[checkNetwork];
      if (result.address !== address || result.chainId !== expectedChainId || typeof result.contractFound !== "boolean" ||
          typeof result.checkedAt !== "string" || Number.isNaN(Date.parse(result.checkedAt)) ||
          typeof result.blockNumber !== "string" || !/^0x[0-9a-f]+$/i.test(result.blockNumber) ||
          typeof result.blockHash !== "string" || !/^0x[0-9a-f]{64}$/i.test(result.blockHash) ||
          typeof result.dataSource !== "string") throw new Error("The verifier response failed strict chain, address, block, or timestamp validation.");
      const network = isElysium ? "Elysium" : typeof result.network === "string" ? result.network : "";
      if (!network) throw new Error("The verifier did not identify the selected network.");
      const chainId = expectedChainId;
      const checkedAt = result.checkedAt;
      const contractFound = result.contractFound;
      const verification: NonNullable<EvidenceEvent["verification"]> = {
        method: isElysium ? "elysium_rpc" : "home_chain_rpc",
        network, chainId, address, contractFound, checkedAt,
        blockNumber: result.blockNumber, blockHash: result.blockHash, dataSource: result.dataSource,
        proxy: result.proxy && typeof result.proxy === "object" ? result.proxy as NonNullable<EvidenceEvent["verification"]>["proxy"] : undefined,
        symbol: typeof result.symbol === "string" ? result.symbol : null,
        decimals: Number.isInteger(result.decimals) ? result.decimals as number : null,
        totalSupplyRaw: typeof result.totalSupplyRaw === "string" ? result.totalSupplyRaw : null,
      };
      const claimText = contractFound
        ? `Contract bytecode was returned at ${address} on ${network} (chain ID ${chainId}) at block ${verification.blockNumber} (${verification.blockHash}).`
        : `No contract bytecode was returned at ${address} on ${network} (chain ID ${chainId}) at block ${verification.blockNumber} (${verification.blockHash}).`;
      const previous = [...events].reverse().find((item) => item.action === "evidence_added" &&
        item.candidate === name && item.verification?.chainId === chainId &&
        item.verification.address.toLowerCase() === address.toLowerCase());
      let comparison = "First observation for this candidate, chain, and address.";
      if (previous?.verification) {
        const before = previous.verification;
        const same = before.contractFound === contractFound &&
          before.symbol === verification.symbol && before.decimals === verification.decimals &&
          before.totalSupplyRaw === verification.totalSupplyRaw &&
          before.proxy?.implementation === verification.proxy?.implementation &&
          before.proxy?.admin === verification.proxy?.admin && before.proxy?.beacon === verification.proxy?.beacon;
        comparison = `Re-run comparison: ${compareObservations({contractFound:before.contractFound,symbol:before.symbol,decimals:before.decimals,totalSupplyRaw:before.totalSupplyRaw,proxy:before.proxy},{contractFound,symbol:verification.symbol,decimals:verification.decimals,totalSupplyRaw:verification.totalSupplyRaw,proxy:verification.proxy})}. Review both block-pinned records.`;
      }
      const scope = "This RPC observation supports only whether bytecode was returned for this exact address on this chain at check time. Any returned ERC-20 metadata calls are recorded separately. It is pinned to one block and does not establish token ownership, home/Elysium equivalence, bridge backing, registry membership, Montra approval, liquidity, or trading status.";
      setEvents((current) => [...current, {
        id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `ev-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        candidate: name, action: "evidence_added", claim: claimText,
        sourceUrl: "", sourceType: "onchain", proves: scope,
        disposition: "active", confidence: "verified",
        area: isElysium ? "elysium_representation" : "home_token",
        createdAt: new Date().toISOString(), verification,
      }]);
      setCheckCandidate(name);
      setMessage(`A timestamped, scope-limited RPC observation was appended. ${comparison} This verifies only the recorded contract-read result, not the wider project or listing claim.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Public contract check failed.");
    } finally { setCheckBusy(false); }
  }

  async function runV4Check(event: React.FormEvent) {
    event.preventDefault();
    const name = checkCandidate.trim(), address = checkAddress.trim();
    if (!name || !/^0x[0-9a-fA-F]{40}$/.test(address)) { setMessage("Enter a candidate name and valid Elysium token contract address."); return; }
    setV4Busy(true); setMessage("");
    try {
      const response = await fetch("/api/verify/uniswap-v4", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address }), signal: AbortSignal.timeout(90000) });
      const data: unknown = await response.json();
      if (!response.ok || !data || typeof data !== "object") throw new Error(data && typeof data === "object" && "error" in data && typeof data.error === "string" ? data.error : "Uniswap v4 check failed.");
      const result = data as Record<string, unknown>;
      if (result.chainId !== 99901 || result.address !== address || typeof result.checkedAt !== "string" || Number.isNaN(Date.parse(result.checkedAt)) || typeof result.poolManager !== "string" || typeof result.searchedFromBlock !== "string" || typeof result.searchedToBlock !== "string" || !Array.isArray(result.pools) || !Array.isArray(result.limitations) || !Number.isInteger(result.poolCountDetected) || typeof result.resultsTruncated !== "boolean") throw new Error("The v4 response failed strict chain, address, range, or result validation.");
      const observation = result as unknown as V4Observation;
      if (!validateV4Observation(result)) throw new Error("The v4 response contained an invalid or forged pool observation.");
      const record: EvidenceEvent = { id: crypto.randomUUID(), candidate: name, action: "evidence_added", claim: `Uniswap v4 PoolManager event scan observed ${observation.poolCountDetected} pool(s) containing ${address} across blocks ${observation.searchedFromBlock}–${observation.searchedToBlock}.`, sourceUrl: "", sourceType: "onchain", proves: observation.limitations.join(" "), disposition: "active", confidence: "verified", area: "liquidity", createdAt: new Date().toISOString(), v4: observation };
      setEvents((current) => [...current, record]);
      setMessage(`Appended v4 observation: ${observation.poolCountDetected} pool(s); scanned ${observation.coverage?.blocksScanned ?? "an unreported number of"} blocks from ${observation.coverage?.fromIso ?? "unknown time"} to ${observation.coverage?.toIso ?? "unknown time"} (${observation.coverage?.durationHours ?? "unknown"} hours). Seven-day coverage ${observation.windowComplete ? "complete" : "NOT complete"}; no seven-day absence inference. Not TVL or usable depth.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Uniswap v4 check failed."); }
    finally { setV4Busy(false); }
  }

  async function recheckWatchlist(name: string) {
    const currentEvents = eventsRef.current;
    const targets = [...new Map(currentEvents.filter(e=>e.candidate===name&&e.action==="evidence_added"&&e.verification).map(e=>[`${e.verification!.chainId}:${e.verification!.address.toLowerCase()}`,e])).values()];
    const v4Targets = [...new Map(currentEvents.filter(e=>e.candidate===name&&e.action==="evidence_added"&&e.v4).map(e=>[e.v4!.address.toLowerCase(),e])).values()];
    if(!targets.length&&!v4Targets.length){setMessage("No prior automated checks are available for this candidate.");return;}
    setCheckBusy(true);let passed=0,failed=0,changed=0;
    for(const item of targets){const v=item.verification!;const network=({1:"ethereum",56:"bsc",42161:"arbitrum",137:"polygon",8453:"base"} as Record<number,string>)[v.chainId];try{
      if(v.method==="home_chain_rpc"&&!network)throw new Error("Unsupported saved network.");
      const response=await fetch(v.method==="elysium_rpc"?"/api/verify/elysium-token":"/api/verify/home-token",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(v.method==="elysium_rpc"?{address:v.address}:{network,address:v.address}),signal:AbortSignal.timeout(20000)});
      const raw:unknown=await response.json();if(!response.ok||!raw||typeof raw!=="object")throw new Error("RPC check unavailable.");
      const r=raw as Record<string,unknown>;if(r.chainId!==v.chainId||typeof r.address!=="string"||r.address.toLowerCase()!==v.address.toLowerCase()||typeof r.blockHash!=="string"||typeof r.blockNumber!=="string"||typeof r.checkedAt!=="string")throw new Error("RPC response failed chain/address/block validation.");
      const next={contractFound:r.contractFound,symbol:r.symbol,decimals:r.decimals,totalSupplyRaw:r.totalSupplyRaw,proxy:r.proxy},before={contractFound:v.contractFound,symbol:v.symbol,decimals:v.decimals,totalSupplyRaw:v.totalSupplyRaw,proxy:v.proxy};if(compareObservations(before,next)==="Changed")changed++;
      setEvents(cur=>[...cur,{...item,id:`recheck-${Date.now()}-${Math.random().toString(36).slice(2)}`,claim:`Recheck at ${r.checkedAt}: bytecode ${r.contractFound?"returned":"not returned"} for ${v.address} on chain ${v.chainId}.`,createdAt:String(r.checkedAt),verification:{...v,contractFound:r.contractFound as boolean,checkedAt:String(r.checkedAt),blockNumber:r.blockNumber as string,blockHash:r.blockHash as string,dataSource:String(r.dataSource||"configured RPC"),symbol:typeof r.symbol==="string"?r.symbol:null,decimals:Number.isInteger(r.decimals)?r.decimals as number:null,totalSupplyRaw:typeof r.totalSupplyRaw==="string"?r.totalSupplyRaw:null},confidence:"verified"}]);passed++;
    }catch(error){failed++;const at=new Date().toISOString();setEvents(cur=>[...cur,{id:`failed-${Date.now()}-${Math.random().toString(36).slice(2)}`,candidate:name,action:"evidence_added",claim:`Automated recheck unavailable for ${v.address} on chain ${v.chainId}: ${error instanceof Error?error.message:"RPC failure"}`,sourceUrl:"",sourceType:"public_api",proves:"A failed check is unknown; it is not evidence that the contract or market does not exist.",disposition:"active",confidence:"claimed",createdAt:at,checkFailure:{checkedAt:at,method:v.method,reason:error instanceof Error?error.message:"RPC failure"},area:item.area}]);}}
    for(const item of v4Targets){const address=item.v4!.address;try{const response=await fetch("/api/verify/uniswap-v4",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({address}),signal:AbortSignal.timeout(90000)});const raw:unknown=await response.json();if(!response.ok||!validateV4Observation(raw))throw new Error("v4 check unavailable or invalid.");const observation=raw as V4Observation;setEvents(cur=>[...cur,{id:`v4-${Date.now()}-${Math.random().toString(36).slice(2)}`,candidate:name,action:"evidence_added",claim:`V4 recheck observed ${observation.poolCountDetected} pool(s) for ${address} across ${observation.searchedFromBlock}–${observation.searchedToBlock}.`,sourceUrl:"",sourceType:"onchain",proves:observation.limitations.join(" "),disposition:"active",confidence:"verified",createdAt:observation.checkedAt,v4:observation,area:"liquidity"}]);passed++;}catch(error){failed++;const at=new Date().toISOString();setEvents(cur=>[...cur,{id:`v4-failed-${Date.now()}-${Math.random().toString(36).slice(2)}`,candidate:name,action:"evidence_added",claim:`Automated v4 recheck unavailable for ${address}: ${error instanceof Error?error.message:"RPC failure"}`,sourceUrl:"",sourceType:"public_api",proves:"Failed v4 reads remain unknown and are not negative market evidence.",disposition:"active",confidence:"claimed",createdAt:at,checkFailure:{checkedAt:at,method:"uniswap_v4",reason:error instanceof Error?error.message:"RPC failure"},area:"liquidity"}]);}}
    setCheckBusy(false);setMessage(`Watchlist recheck for ${name}: ${passed} observations appended, ${changed} changed, ${failed} unavailable. Prior records retained.`);
  }

  function shareCandidate(name: string) {
    const candidateEvents = events.filter((event) => event.candidate === name);
    const snapshot = {
      format: "montra-listings-candidate-profile", version: 1,
      candidate: name, createdAt: new Date().toISOString(), events: candidateEvents,
    };
    // Candidate profile v1 links intentionally retain standard (not URL-safe) base64.
    const encoded = encodeBase64Json(snapshot, "standard");
    const slug = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "candidate";
    const url = `${window.location.origin}/candidate/${encodeURIComponent(slug)}#profile=${encoded}`;
    navigator.clipboard.writeText(url).then(
      () => setMessage("Shareable candidate profile link copied. It contains a snapshot of this candidate's evidence and review history."),
      () => setMessage(`Copy this candidate profile link: ${url}`),
    );
  }

  function exportLedger() {
    const blob = new Blob([JSON.stringify({ format: "montra-listings-evidence-ledger", version: 1, exportedAt: new Date().toISOString(), events }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = "montra-listings-evidence-ledger.json";
    anchor.click(); URL.revokeObjectURL(url);
  }

  async function importLedger(file?: File) {
    if (!file) return;
    try {
      if (file.size > MAX_IMPORT_BYTES) throw new Error("Ledger file is too large (maximum 2 MB).");
      const parsed = JSON.parse(await file.text());
      if (parsed?.format !== "montra-listings-evidence-ledger" || parsed?.version !== 1 || !Array.isArray(parsed.events)) throw new Error("Unsupported ledger format.");
      if (parsed.events.length > MAX_EVENTS) throw new Error("Ledger contains too many events (maximum 5,000).");
      const imported = (parsed.events.filter(isEvent) as EvidenceEvent[]).map((item) => item.confidence === "verified" ? { ...item, confidence: "claimed" as const } : item);
      setEvents((current) => {
        const ids = new Set(current.map((item) => item.id));
        return [...current, ...imported.filter((item) => !ids.has(item.id))];
      });
      setMessage(`Imported ${imported.length} valid event(s); duplicate IDs were ignored. Imported RPC labels were downgraded to Claimed until re-run here.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not import this ledger."); }
  }

  useEffect(()=>{if(!ready)return;const run=()=>{if(document.visibilityState!=="visible")return;const key="montra-listings:last-watchlist-recheck";const last=Number(localStorage.getItem(key)||"0");if(Date.now()-last<15*60*1000)return;localStorage.setItem(key,String(Date.now()));const names=[...new Set(eventsRef.current.filter(e=>e.action==="evidence_added"&&(e.verification||e.v4)).map(e=>e.candidate))];names.forEach(name=>{void recheckWatchlist(name);});};document.addEventListener("visibilitychange",run);const timer=window.setTimeout(run,1200);return()=>{document.removeEventListener("visibilitychange",run);window.clearTimeout(timer);};},[ready]);
  return <section className="ledger-section">
    <div className="ledger-heading"><div><p className="eyebrow">CANDIDATE RECORD / LOCAL EVIDENCE HISTORY</p><h2>Keep a record<br/><em>of every claim.</em></h2><p className="muted">Append evidence notes to the shared public record. New notes and review decisions are retained; browser backup remains available if shared storage is offline.</p></div><div className="ledger-count"><strong>{events.length}</strong><span>EVENTS LOADED</span></div></div>
    <div className="ledger-warning">PUBLIC EVIDENCE RECORD · Evidence notes are appended to shared project storage and remain <b>Claimed</b> until independently checked. This is not an official Montra listing record. Automated checks can verify only the narrow RPC observation they actually performed.</div>
    <div className="ledger-warning"><b>SHARED EVIDENCE STORAGE</b><br/>{sharedStatus}<br/>Public evidence notes are append-only. The owner key is only needed to sync verified observations or perform bulk ledger updates. Your browser backup remains available when shared storage is offline.<div className="ledger-actions"><input aria-label="Shared ledger write key" type="password" autoComplete="off" placeholder="Owner write key" value={writeKey} onChange={(e) => { setWriteKey(e.target.value); sessionStorage.setItem("montra-listings:ledger-write-key", e.target.value); }} /><button className="button button-quiet" type="button" onClick={() => { sessionStorage.removeItem("montra-listings:ledger-write-key"); setWriteKey(""); setSharedStatus("Write key cleared from this session."); }}>Clear key</button></div></div>

    <form className="ledger-form" onSubmit={runContractCheck}>
      <div className="ledger-form-intro"><p className="eyebrow">REPRODUCIBLE CHECK / PUBLIC EVM RPC</p><h3>Record a contract observation.</h3><p className="muted">Run the existing read-only verifier and append its timestamped result to a candidate profile. A Verified label applies only to the exact chain/address observation below.</p></div>
      <label className="field"><span>Candidate / project name *</span><input value={checkCandidate} onChange={(e) => setCheckCandidate(e.target.value)} list="ledger-candidates" placeholder="Project name" required/><datalist id="ledger-candidates">{candidates.map((name) => <option key={name} value={name}/>)}</datalist></label>
      <label className="field"><span>Network</span><select value={checkNetwork} onChange={(e) => setCheckNetwork(e.target.value)}><option value="elysium">Elysium · 99901</option><option value="ethereum">Ethereum · 1</option><option value="bsc">BNB Smart Chain · 56</option><option value="arbitrum">Arbitrum One · 42161</option><option value="polygon">Polygon · 137</option><option value="base">Base · 8453</option></select></label>
      <label className="field field-wide"><span>Token contract address *</span><input value={checkAddress} onChange={(e) => setCheckAddress(e.target.value)} placeholder="0x…" required/></label>
      <div className="ledger-actions"><button className="button button-primary" type="submit" disabled={checkBusy}>{checkBusy ? "Checking public RPC…" : "Run check + append verified observation"}</button></div>
    </form>
    <form className="ledger-form verification-ledger-form" onSubmit={runV4Check}>
      <div className="ledger-form-intro"><p className="eyebrow">MARKET OBSERVATION / UNISWAP V4</p><h3>Check Elysium v4 pools.</h3><p className="muted">Scans the bounded recent block range for pools containing this token and records initialization, liquidity-change and swap events.</p></div>
      <label className="field"><span>Candidate / project name *</span><input value={checkCandidate} onChange={(e) => setCheckCandidate(e.target.value)} placeholder="Project name" required/></label>
      <label className="field"><span>Elysium token contract address *</span><input value={checkAddress} onChange={(e) => setCheckAddress(e.target.value)} placeholder="0x…" required/></label>
      <div className="ledger-actions"><button className="button button-primary" type="submit" disabled={v4Busy}>{v4Busy ? "Scanning v4 events…" : "Run v4 check + append observation"}</button></div>
    </form>
    <form className="ledger-form" onSubmit={addEvidence}>
      <label className="field"><span>Candidate / project name *</span><input value={candidate} onChange={(e) => setCandidate(e.target.value)} list="ledger-candidates" placeholder="Project name" required/><datalist id="ledger-candidates">{candidates.map((name) => <option key={name} value={name}/>)}</datalist></label>
      <label className="field"><span>Evidence source type</span><select value={sourceType} onChange={(e) => setSourceType(e.target.value as EvidenceEvent["sourceType"])}><option value="project_submission">Project submission</option><option value="official_announcement">Official public announcement</option><option value="public_api">Public API</option><option value="onchain">On-chain reference supplied</option><option value="manual_review">Manual review note</option></select></label>
      <label className="field"><span>Readiness area</span><select value={area} onChange={(e) => setArea(e.target.value as NonNullable<EvidenceEvent["area"]>)}><option value="project_identity">Project identity</option><option value="home_token">Home-chain token</option><option value="elysium_representation">Elysium representation</option><option value="bridge_route">Bridge / representation route</option><option value="inventory">Inventory preparation</option><option value="market_maker">Market-maker arrangement</option><option value="liquidity">Market liquidity</option><option value="trading_status">Trading status</option><option value="general">General / uncategorized</option></select></label>
      <label className="field field-wide"><span>Claim / observation *</span><textarea value={claim} onChange={(e) => setClaim(e.target.value)} placeholder="Describe exactly what is being claimed or observed…" required rows={3}/></label>
      <label className="field field-wide"><span>Public source URL</span><input value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://…"/></label>
      <label className="field field-wide"><span>What does this source actually prove?</span><textarea value={proves} onChange={(e) => setProves(e.target.value)} placeholder="Be precise. For example: confirms a contract exists, not that supply is backed." rows={2}/></label>
      <div className="ledger-actions"><button className="button button-primary" type="submit">Append evidence note +</button><button className="button button-quiet" type="button" onClick={exportLedger}>Export full history ↓</button><label className="button button-quiet import-button">Import ledger ↑<input type="file" accept="application/json,.json" onChange={(e) => importLedger(e.target.files?.[0])}/></label></div>
    </form>
    {message && <p className="form-feedback" role="status">{message}</p>}
    <div className="ledger-timeline"><div className="ledger-timeline-head"><h3>Evidence timeline</h3><span>{visibleEvents.length} shown / {events.length} total</span></div>
      <label className="ledger-filter"><span>FILTER CANDIDATE</span><select value={selectedCandidate} onChange={(e) => setSelectedCandidate(e.target.value)}><option value="all">All candidates</option>{candidates.map((name) => <option key={name} value={name}>{name}</option>)}</select>{selectedCandidate !== "all" && <><button className="button button-quiet" type="button" onClick={() => shareCandidate(selectedCandidate)}>Share candidate profile ↗</button><button className="button button-quiet" type="button" disabled={checkBusy} onClick={() => recheckWatchlist(selectedCandidate)}>Recheck watchlist ↻</button></>}</label>
      {selectedCandidate !== "all" && <div className="ledger-warning">INDEPENDENT RESEARCH STAGE · <b>{selectedLifecycle ?? "UNKNOWN"}</b><br/>Derived only from this browser’s active, matching, fresh evidence. This is not an official Montra Listings status. A failed, stale, truncated or mismatched check remains Unknown.</div>}
      {visibleEvents.length === 0 ? <div className="ledger-empty">No candidate evidence recorded yet. Add a note above; an honest empty ledger is better than invented listings.</div> :
        visibleEvents.map((event) => <article className="ledger-event" key={event.id}>
          <div className="ledger-event-top"><strong>{event.candidate}</strong><span>{new Date(event.createdAt).toLocaleString()}</span></div>
          <p>{event.claim}</p>
          {event.action === "evidence_added" && <><div className="ledger-meta"><span>{sourceLabels[event.sourceType]}</span><b>{event.confidence === "verified" ? "VERIFIED · LIMITED SCOPE" : "CLAIMED"}</b><span>{(latestDisposition.get(event.id) ?? event.disposition).toUpperCase()}</span></div>{event.sourceUrl && <a href={event.sourceUrl} target="_blank" rel="noreferrer">{event.sourceUrl} ↗</a>}{event.proves && <small>Scope: {event.proves}</small>}{event.v4 && <small>V4 · {event.v4.poolCountDetected} pool(s) · blocks {event.v4.searchedFromBlock}–{event.v4.searchedToBlock} · {event.v4.coverage?.blocksScanned ?? "unknown"} blocks scanned · {event.v4.coverage?.fromIso ?? "start time unavailable"} to {event.v4.coverage?.toIso ?? "end time unavailable"} ({event.v4.coverage?.durationHours ?? "unknown"} hours) · seven-day coverage {event.v4.coverage?.sevenDayCoverageComplete ? "complete" : "NOT established"} · {event.v4.pools.map((pool) => `${pool.poolId.slice(0, 12)}… ${pool.currency0}/${pool.currency1}; ${pool.liquidityChangeEvents} liquidity events; net event delta ${pool.netLiquidityDeltaFromEvents}; ${pool.lastSwap ? `last swap block ${pool.lastSwap.blockNumber}` : "no swap observed"}`).join(" | ")}</small>}{event.verification && <small>RPC read · {event.verification.network} ({event.verification.chainId}) · {event.verification.address} · {event.verification.contractFound ? "bytecode returned" : "no bytecode returned"}{event.verification.symbol ? ` · symbol ${event.verification.symbol}` : ""}{event.verification.decimals !== null ? ` · decimals ${event.verification.decimals}` : ""}{event.verification.totalSupplyRaw ? ` · raw supply ${event.verification.totalSupplyRaw}` : ""}{event.verification.blockNumber ? ` · block ${event.verification.blockNumber}` : ""}{event.verification.blockHash ? ` · hash ${event.verification.blockHash}` : ""}{event.verification.dataSource ? ` · source ${event.verification.dataSource}` : ""}{event.verification.proxy?.implementation ? ` · EIP-1967 implementation ${event.verification.proxy.implementation}` : ""}{event.verification.proxy?.admin ? ` · EIP-1967 admin ${event.verification.proxy.admin}` : ""}{event.verification.proxy?.beacon ? ` · EIP-1967 beacon ${event.verification.proxy.beacon}` : ""}</small>}
          <div className="ledger-review-actions">{!latestDisposition.has(event.id) && <><button type="button" onClick={() => changeStatus(event, "disputed")}>Append dispute</button><button type="button" onClick={() => changeStatus(event, "superseded")}>Mark superseded</button></>}</div></>}
          {event.action === "status_changed" && <div className="ledger-meta"><span>LOCAL REVIEW EVENT</span><b>{event.disposition.toUpperCase()}</b>{event.relatedEventId && <span>Ref: {event.relatedEventId.slice(0, 8)}</span>}</div>}
        </article>)}
    </div>
  </section>;
}
