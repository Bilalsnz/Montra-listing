"use client";

import Link from "next/link";
import { deriveLifecycle } from "../../../lib/evidence-engine.mjs";
import { decodeBase64Json } from "../../../lib/share-codec.mjs";
import { useEffect, useMemo, useState } from "react";

type Area = "project_identity" | "home_token" | "elysium_representation" | "bridge_route" | "inventory" | "market_maker" | "liquidity" | "trading_status" | "general";
type V4Pool = { poolId: string; currency0: string; currency1: string; fee: number | null; tickSpacing: number | null; hooks: string | null; initializedAtBlock: string | null; liquidityChangeEvents: number; netLiquidityDeltaFromEvents: string; lastSwap: null | { blockNumber: string | null; transactionHash: string | null; amount0Raw: string; amount1Raw: string; activeLiquidityAtLastSwap: string; fee: number } };
type V4Observation = { network: "Elysium"; chainId: 99901; address: string; poolManager: string; searchedFromBlock: string; searchedToBlock: string; checkedAt: string; poolCountDetected: number; resultsTruncated: boolean; pools: V4Pool[]; coverage?: { blocksScanned: number; fromIso: string | null; toIso: string | null; durationHours: number | null; sevenDayCoverageComplete: boolean }; limitations: string[] };
type EvidenceEvent = {
  id: string; candidate: string; action: "evidence_added" | "status_changed"; claim: string;
  sourceUrl: string; sourceType: "project_submission" | "official_announcement" | "public_api" | "onchain" | "manual_review";
  proves: string; disposition: "active" | "disputed" | "superseded"; confidence: "claimed" | "verified";
  createdAt: string; relatedEventId?: string; area?: Area;
  v4?: V4Observation; verification?: { method: "elysium_rpc" | "home_chain_rpc"; network: string; chainId: number; address: string; contractFound: boolean; checkedAt: string; blockNumber?: string; blockHash?: string; dataSource?: string; proxy?: { pattern: "eip1967"; implementation: string | null; admin: string | null; beacon: string | null; readStatus?: "complete" | "partial" }; symbol: string | null; decimals: number | null; totalSupplyRaw: string | null };
};
type Snapshot = { format: "montra-listings-candidate-profile"; version: 1; candidate: string; createdAt: string; events: EvidenceEvent[] };

const areas: { id: Area; label: string; guidance: string }[] = [
  { id: "project_identity", label: "Project identity", guidance: "Project identity and official public channels." },
  { id: "home_token", label: "Home-chain token", guidance: "Original token contract and its public metadata." },
  { id: "elysium_representation", label: "Elysium representation", guidance: "The Elysium-side token contract and its relationship to the original asset." },
  { id: "bridge_route", label: "Bridge / representation route", guidance: "Route documentation and independently reconcilable transfer or backing records." },
  { id: "inventory", label: "Inventory preparation", guidance: "Publicly supportable information about inventory preparation; no private keys or confidential balances." },
  { id: "market_maker", label: "Market-maker arrangement", guidance: "Public confirmation of any market-maker arrangement. A claim alone is not confirmation." },
  { id: "liquidity", label: "Market liquidity", guidance: "Pool existence, liquidity events, depth, and their timestamps." },
  { id: "trading_status", label: "Trading status", guidance: "Authoritative market state or reproducible successful trading activity." },
  { id: "general", label: "General / uncategorized", guidance: "Evidence that does not fit another readiness area." },
];

function decode(value: string): Snapshot | null {
  if (value.length > 2800000) return null;
  try {
    const parsed = decodeBase64Json(value, "standard", 2800000);
    if (!parsed) return null;
    if (parsed?.format !== "montra-listings-candidate-profile" || parsed?.version !== 1 ||
      typeof parsed.candidate !== "string" || parsed.candidate.length === 0 || parsed.candidate.length > 120 ||
      typeof parsed.createdAt !== "string" || Number.isNaN(Date.parse(parsed.createdAt)) ||
      !Array.isArray(parsed.events) || parsed.events.length > 5000) return null;
    const events = parsed.events.filter((e: unknown) => {
      if (!e || typeof e !== "object") return false;
      const item = e as Partial<EvidenceEvent>;
      return item.candidate === parsed.candidate && typeof item.id === "string" && item.id.length <= 128 &&
        (item.action === "evidence_added" || item.action === "status_changed") && typeof item.claim === "string" && item.claim.length <= 2000 &&
        typeof item.createdAt === "string" && !Number.isNaN(Date.parse(item.createdAt)) && typeof item.sourceUrl === "string" && item.sourceUrl.length <= 2048 && (item.sourceUrl === "" || (() => { try { const u = new URL(item.sourceUrl); return u.protocol === "https:" && !u.username && !u.password; } catch { return false; } })()) &&
        typeof item.proves === "string" && item.proves.length <= 2000 &&
        ["project_submission", "official_announcement", "public_api", "onchain", "manual_review"].includes(String(item.sourceType)) &&
        ["active", "disputed", "superseded"].includes(String(item.disposition)) &&
        (item.confidence === "claimed" || (item.confidence === "verified" &&
          item.action === "evidence_added" && !!item.verification &&
          (item.verification.method === "elysium_rpc" || item.verification.method === "home_chain_rpc") &&
          typeof item.verification.network === "string" && Number.isInteger(item.verification.chainId) &&
          /^0x[0-9a-fA-F]{40}$/.test(item.verification.address) && typeof item.verification.contractFound === "boolean" &&
          typeof item.verification.checkedAt === "string" &&
          (item.verification.symbol === null || typeof item.verification.symbol === "string") &&
          (item.verification.decimals === null || Number.isInteger(item.verification.decimals)) &&
          (item.verification.totalSupplyRaw === null || typeof item.verification.totalSupplyRaw === "string") &&
          (item.verification.proxy === undefined || item.verification.proxy.pattern === "eip1967")));
    });
    // A share URL is user-controlled snapshot data, not a fresh RPC execution.
    // Preserve the historical observation fields but never inherit its Verified badge.
    const unconfirmed = events.map((event: EvidenceEvent) => event.confidence === "verified" ? { ...event, confidence: "claimed" as const } : event);
    return { format: parsed.format, version: 1, candidate: parsed.candidate, createdAt: parsed.createdAt, events: unconfirmed };
  } catch { return null; }
}

function currentDisposition(event: EvidenceEvent, all: EvidenceEvent[]) {
  return all.filter((item) => item.action === "status_changed" && item.relatedEventId === event.id).at(-1)?.disposition ?? event.disposition;
}

export default function CandidateProfile({ slug }: { slug: string }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const hash = window.location.hash;
    if (hash.startsWith("#profile=")) setSnapshot(decode(hash.slice(9)));
    setLoaded(true);
  }, []);

  const report = useMemo(() => areas.map((area) => {
    const entries = (snapshot?.events ?? []).filter((event) => event.action === "evidence_added" && (event.area ?? "general") === area.id);
    const dispositions = entries.map((event) => currentDisposition(event, snapshot?.events ?? []));
    const active = dispositions.filter((value) => value === "active").length;
    const disputed = dispositions.filter((value) => value === "disputed").length;
    const superseded = dispositions.filter((value) => value === "superseded").length;
    return { ...area, entries, active, disputed, superseded };
  }), [snapshot]);

  if (!loaded) return <main className="site-shell candidate-profile"><p className="eyebrow">LOADING SHARED RECORD</p></main>;
  if (!snapshot) return <main className="site-shell candidate-profile">
    <header className="site-nav"><Link className="wordmark" href="/">M✳ MONTRA LISTINGS</Link><span>SHARED CANDIDATE PROFILE</span><Link href="/dossier">Project workspace ↗</Link></header>
    <section className="page-intro"><p className="eyebrow">PROFILE NOT AVAILABLE</p><h1>Link data<br/><em>not found.</em></h1><p>This share link does not contain a readable candidate snapshot. Ask the sender to generate a fresh profile link from their candidate evidence ledger.</p><Link className="button button-primary" href="/dossier">Open project workspace ↗</Link></section>
  </main>;

  const evidenceItems = snapshot.events.filter((event) => event.action === "evidence_added");
  const evidenceCount = evidenceItems.length;
  const lifecycle = deriveLifecycle(snapshot.events as any[]);
  const verifiedCount = evidenceItems.filter((event) => event.confidence === "verified").length;
  const claimedCount = evidenceCount - verifiedCount;
  const totalActive = report.reduce((sum, item) => sum + item.active, 0);
  const totalDisputed = report.reduce((sum, item) => sum + item.disputed, 0);
  const totalSuperseded = report.reduce((sum, item) => sum + item.superseded, 0);
  return <main className="site-shell candidate-profile">
    <header className="site-nav"><Link className="wordmark" href="/">M✳ MONTRA LISTINGS</Link><span>INDEPENDENT CANDIDATE RECORD</span><Link href="/methodology">Methodology ↗</Link></header>
    <section className="page-intro profile-intro"><p className="eyebrow">SHAREABLE CANDIDATE PROFILE / EVIDENCE SNAPSHOT</p><h1>{snapshot.candidate}<br/><em>readiness report.</em></h1><p>A public snapshot of submitted evidence and reproducible public RPC observations. “Verified” applies only to the exact check scope recorded; it is not a Montra application, approval, listing confirmation, or readiness certification.</p><div className="profile-meta"><span>SNAPSHOT CREATED {new Date(snapshot.createdAt).toLocaleString()}</span><span>{evidenceCount} EVIDENCE ITEM(S) · {verifiedCount} VERIFIED CHECK(S)</span><span>{totalActive} ACTIVE · {totalDisputed} DISPUTED · {totalSuperseded} SUPERSEDED</span></div><div className="profile-lifecycle"><b>LIFECYCLE · {lifecycle}</b><p>{lifecycle === "SEEDING" ? "A verified Elysium contract observation and a v4 pool initialization observation are present. This app-defined signal does not prove backing, usable depth, or Montra status." : evidenceCount > 0 ? "A candidate claim or evidence record exists. No complete Seeding evidence pair is present." : "No candidate evidence is present in this snapshot. Lifecycle is Unknown."}</p><small>These are app-defined evidence labels, not Montra status or approval.</small></div></section>
    <section className="profile-trust-banner"><strong>NO AUTOMATIC READINESS SCORE</strong><p>Manual entries remain <b>Claimed</b>. Any RPC observation inside this shared snapshot is historical, user-supplied data and is displayed as <b>Claimed</b> until independently re-run from the project workspace. They do not prove token identity across chains, bridge backing, ownership, official registry membership, approval, liquidity, or trading status.</p></section>
    <section className="profile-trust-banner"><strong>BRIDGE MAPPING · NOT INDEPENDENTLY ESTABLISHED</strong><p>No candidate-specific origin/destination contract pair or independently reconciled bridge backing is established by this snapshot. Matching token names, symbols, or metadata do not prove that two contracts represent the same asset. This label changes only when authoritative route documentation and independently checkable per-token on-chain evidence are available.</p></section>
    <section className="profile-report"><div className="section-heading"><div><p className="eyebrow">READINESS COVERAGE / BY AREA</p><h2>What is on<br/><em>the record.</em></h2></div><p className="muted">Areas without submitted evidence are marked “No evidence supplied”. That is not proof that the underlying work has not happened.</p></div>
      <div className="profile-area-list">{report.map((area) => <article className="profile-area" key={area.id}>
        <div className="profile-area-head"><div><span>{area.label}</span><small>{area.guidance}</small></div><b>{area.entries.length ? `${area.entries.length} ITEM(S)` : "NO EVIDENCE SUPPLIED"}</b></div>
        {area.entries.length > 0 && <div className="profile-evidence-list">{area.entries.map((event) => <div className="profile-evidence" key={event.id}>
          <div className="profile-evidence-top"><b>{event.confidence === "verified" ? "VERIFIED · LIMITED SCOPE" : "CLAIMED"}</b><span>{event.sourceType.replaceAll("_", " ").toUpperCase()}</span><span>{(currentDisposition(event, snapshot.events) === "active" ? "ACTIVE CLAIM" : currentDisposition(event, snapshot.events).toUpperCase())}</span><time>{new Date(event.createdAt).toLocaleString()}</time></div>
          <p>{event.claim}</p>
          {event.proves && <small>Stated scope: {event.proves}</small>}{event.v4 && <small>Historical v4 observation · Elysium chain 99901 · blocks {event.v4.searchedFromBlock}–{event.v4.searchedToBlock} · {event.v4.coverage?.blocksScanned ?? "unknown"} blocks scanned · {event.v4.coverage?.fromIso ?? "start time unavailable"} to {event.v4.coverage?.toIso ?? "end time unavailable"} ({event.v4.coverage?.durationHours ?? "unknown"} hours) · seven-day coverage {event.v4.coverage?.sevenDayCoverageComplete ? "complete" : "NOT established"} · {event.v4.poolCountDetected} pool(s) detected{event.v4.resultsTruncated ? " (truncated)" : ""}. {event.v4.pools.map((pool) => `Pool ${pool.poolId} pairs ${pool.currency0} / ${pool.currency1}; ${pool.liquidityChangeEvents} liquidity events; net event delta ${pool.netLiquidityDeltaFromEvents}; ${pool.lastSwap ? `last swap at block ${pool.lastSwap.blockNumber}` : "no swap observed"}.`).join(" ")}</small>}{event.verification && <small>RPC observation · {event.verification.network} (chain {event.verification.chainId}) · {event.verification.address} · {event.verification.contractFound ? "bytecode returned" : "no bytecode returned"} · checked {new Date(event.verification.checkedAt).toLocaleString()}{event.verification.symbol ? ` · symbol ${event.verification.symbol}` : ""}{event.verification.decimals !== null ? ` · decimals ${event.verification.decimals}` : ""}{event.verification.totalSupplyRaw ? ` · raw supply ${event.verification.totalSupplyRaw}` : ""}{event.verification.blockNumber ? ` · block ${event.verification.blockNumber}` : ""}{event.verification.blockHash ? ` · hash ${event.verification.blockHash}` : ""}{event.verification.proxy?.implementation ? ` · EIP-1967 implementation ${event.verification.proxy.implementation}` : ""}{event.verification.proxy?.readStatus ? ` · proxy slots ${event.verification.proxy.readStatus === "complete" ? "all read" : "some reads failed"}` : ""}</small>}
          {event.sourceUrl && <a href={event.sourceUrl} target="_blank" rel="noreferrer">Open submitted source ↗</a>}
        </div>)}</div>}
      </article>)}</div>
    </section>
    <section className="profile-conclusion"><p className="eyebrow">REPORT CONCLUSION</p><h2>Readiness is<br/><em>not certified.</em></h2><p>This snapshot records {evidenceCount} evidence item(s): {verifiedCount} narrow-scope RPC observation(s) and {claimedCount} manually submitted claim(s); {totalActive} currently active, {totalDisputed} disputed, and {totalSuperseded} superseded by local review events. These local dispositions are not independent findings. No bridge backing, Montra registry membership, Montra approval, market-maker participation, liquidity sufficiency, or trading status is certified by this report.</p><p className="fine-print">SHARE SNAPSHOT · Data is encoded in this URL fragment. Anyone with the link can read it. The snapshot does not update when the sender changes their local ledger; request a new link for updates.</p><Link className="button button-quiet" href="/methodology">Read verification methodology ↗</Link></section>
    <footer className="site-footer"><span>M✳ MONTRA LISTINGS</span><span>INDEPENDENT · READ-ONLY · EVIDENCE-LED</span><Link href="/dossier">Prepare a candidate ↗</Link></footer>
  </main>;
}
